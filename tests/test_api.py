import unittest
from secrets import token_hex
from types import SimpleNamespace as Obj
from unittest.mock import patch, AsyncMock
from fastapi.testclient import TestClient
from fastapi import HTTPException
from railway.app import main as m


class Contract(unittest.TestCase):
    def setUp(self):
        auth = patch.object(m, 'SHARED_SECRET', token_hex())
        auth.start()
        self.addCleanup(auth.stop)
        self.api = TestClient(m.app)
        self.api.headers['authorization'] = 'Bearer ' + m.SHARED_SECRET
        self.addCleanup(self.api.close)
        self.payload = dict(api_key=token_hex(), message='unit')

    def test_health(self):
        self.assertEqual(self.api.get('/health').status_code, 200)
        self.assertTrue(self.api.get('/api/health').headers['x-request-id'])
        self.api.headers.clear()
        self.assertEqual(self.api.get('/api/health').status_code, 401)

    def test_validation(self):
        marker = token_hex(300)
        res = self.api.post('/api/models', json={'api_key': marker})
        self.assertEqual(res.status_code, 422)
        self.assertNotIn(marker, res.text)

    def test_local_guards(self):
        with self.assertRaises(HTTPException): m.validate_provider_base_url('https://example.invalid')
        with self.assertRaises(ValueError): m.validate_public_url('http://127.0.0.1')
        with self.assertRaises(ValueError): m.validate_public_url('file:///')

    def test_provider_host_normalization(self):
        # DNS is mocked to a public address; case and a terminal dot
        # must not bypass or incorrectly fail the provider allowlist.
        public_record = (2, 1, 6, "", ("8.8.8.8", 443))
        with patch.object(m.socket, "getaddrinfo", return_value=[public_record]) as resolver:
            accepted = m.validate_provider_base_url("https://API.OPENAI.COM.:443/v1")
        self.assertEqual(accepted, "https://API.OPENAI.COM.:443/v1")
        resolver.assert_called_once_with("api.openai.com", 443, type=m.socket.SOCK_STREAM)

    def test_uploads(self):
        for name, data, mime, code in [('a.png', b'bad', 'image/png', 415), ('a.txt', b'', 'text/plain', 400),
                ('a.bin', b'x', 'text/plain', 415), ('a.txt', b'x'*(m.MAX_UPLOAD_BYTES+1), 'text/plain', 413)]:
            r = self.api.post('/api/chat', data=self.payload, files={'files': (name, data, mime)})
            self.assertEqual(r.status_code, code)

    def test_text_and_context(self):
        client = AsyncMock()
        client.chat.completions.create.return_value = Obj(choices=[Obj(message=Obj(content='ok'))])
        with patch.object(m, 'get_ai_client', return_value=client):
            r = self.api.post('/api/chat', data=dict(self.payload, model='fixture', history='[{"role":"assistant","content":"first"}]'), files={'files': ('a.txt', b'attachment', 'text/plain')})
        self.assertEqual(r.json(), {'reply': 'ok'})
        sent = client.chat.completions.create.await_args.kwargs
        self.assertEqual(sent['model'], 'fixture')
        self.assertEqual(sent['messages'][-2]['content'], 'first')
        self.assertIn('attachment', sent['messages'][-1]['content'][-1]['text'])
        client.close.assert_awaited_once()

    def test_provider_errors(self):
        for status, expected in [(401,403),(404,404),(402,402),(429,429),(500,502),(408,504)]:
            err = Exception(token_hex()); err.status_code = status
            mapped = m.provider_error(err)
            self.assertEqual(mapped.status_code, expected)
            self.assertNotIn(str(err), mapped.detail)

    def test_empty_tools(self):
        client = AsyncMock()
        msg = Obj(tool_calls=[], model_dump=lambda **kw: {})
        client.chat.completions.create.return_value = Obj(choices=[Obj(message=msg)])
        with patch.object(m, 'get_ai_client', return_value=client):
            r = self.api.post('/api/browser/task', json=dict(api_key=token_hex(),task='read'))
        self.assertEqual(r.status_code, 422)
        client.close.assert_awaited_once()

    def test_tool_roundtrip(self):
        client = AsyncMock()
        call = Obj(function=Obj(name='browser_wait', arguments='{}'), id='one')
        responses = []
        for calls in ([call], []):
            msg = Obj(tool_calls=calls, content='ok', model_dump=lambda **kw: {'role':'assistant'})
            responses.append(Obj(choices=[Obj(message=msg)]))
        client.chat.completions.create.side_effect = responses
        with patch.object(m,'get_ai_client',return_value=client):
            r = self.api.post('/api/browser/task', json=dict(api_key=token_hex(),task='wait'))
        self.assertEqual(r.status_code,200)
        sent = client.chat.completions.create.await_args.kwargs['messages']
        self.assertTrue(any(row.get('tool_call_id')=='one' for row in sent))

    def test_text_only(self):
        with patch.object(m,'validate_provider_base_url',return_value='https://api.groq.com/openai/v1'):
            res = self.api.post('/api/chat', data=dict(self.payload, model='llama-3.3-70b-versatile'),
                                files={'files': ('a.png', b'\x89PNG\r\n\x1a\n','image/png')})
        self.assertEqual(res.status_code,415)
