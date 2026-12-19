from pathlib import Path
from secrets import token_hex
from playwright.sync_api import sync_playwright, expect

html = Path('frontend/dist/index.html').read_text()
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(reduced_motion='reduce', locale='en-US')
    attempts = []
    def intercept(route):
        if route.request.url.endswith('/api/chat'):
            attempts.append(b'fixture.txt' in route.request.post_data_buffer)
            if len(attempts)==1:
                return route.fulfill(status=429,json={})
            return route.fulfill(json={'reply':'**done**\n\n|a|b|\n|---|---|\n|c|d|\n\n![demo](https://example.org/photo.png)'})
        if '/api/' in route.request.url: return route.fulfill(json={'status':'ok'})
        if route.request.resource_type=='document': return route.fulfill(body=html,content_type='text/html')
        route.abort()
    page.route('**/*', intercept)
    page.goto('https://unit.example.org/#/providers')
    page.locator('input[type=password]').fill(token_hex())
    page.evaluate("location.hash='/chat'")
    page.locator('input[type=file]').set_input_files({'name':'fixture.txt','mimeType':'text/plain','buffer':b'test'})
    field = page.locator('#chat-input')
    field.fill('one'); field.press('Enter')
    page.get_by_text('Retry',exact=True).first.click(timeout=5000)
    expect(page.locator('table')).to_be_visible()
    expect(page.get_by_text('done',exact=True)).to_be_visible()
    expect(page.get_by_text('نمایش تصویر خارجی',exact=False)).to_be_visible()
    assert attempts == [True,True]
    page.set_viewport_size({'width':390,'height':844})
    for route in ('chat','browser','files','settings','providers','logs',''):
        page.evaluate('x=>location.hash="/"+x',route)
        page.wait_for_timeout(400)
        assert '404' not in page.title()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),route
    print('Chromium: retry, attachment, markdown, mobile routes passed')
    browser.close()
