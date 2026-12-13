import os, json, threading, http.server, functools
from playwright.sync_api import sync_playwright
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=".browser")
server = http.server.ThreadingHTTPServer(("127.0.0.1",0),handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME"), proxy={"server":os.environ["HTTPS_PROXY"],"bypass":"127.0.0.1,localhost"} if os.getenv("HTTPS_PROXY") else None)
    page = browser.new_page(viewport={"width":1440,"height":960},ignore_https_errors=bool(os.getenv("WORKSPACE_PROXY")))
    page.on("pageerror",lambda e:print(str(e)[:160]))
    page.on("requestfailed",lambda r:print(r.url[:80],r.failure))
    page.set_default_timeout(120000)
    page.goto("http://127.0.0.1:%d/" % server.server_port)
    page.evaluate("""()=>{window.records=[];addEventListener('verified',e=>records.push(e.detail))}""")
    def finish(state):
        page.click("#confirm")
        for _ in range(120):
            page.wait_for_timeout(4000)
            txt=page.inner_text("#progress")
            print(txt,flush=True)
            if "Final schedule verified" in txt:break
            if page.locator("#progress button").count():page.click("#progress button")
            if "unavailable" in txt and "Retry" not in txt:raise RuntimeError(txt)
        assert state in txt
        log=page.evaluate("records")
        with open("evidence/browser-%s.json"%log[0]["latestFinal"]["number"],"w") as out:json.dump(log,out,indent=2)
        assert log[-1]["latestFinal"]["state"]==state
    page.wait_for_selector("#lab code")
    dj=page.inner_text("#lab code")
    page.click("#lab button:first-child")
    page.click("#new")
    page.fill("#title","Blue Hour FM")
    page.fill("#dj",dj)
    page.click("form .primary")
    finish("OPEN")
    assert page.is_disabled("#edit")
    page.click("#lab button:nth-child(2)")
    for ids,state in [(["1441164430","1441164585"],"OVERRUN"),(["1441164582","1441164589"],"LOCKED")]:
        page.click("#edit")
        for i,value in enumerate(ids):page.locator("form input").nth(i).fill(value)
        page.click("form .primary")
        finish(state)
    with page.expect_download() as d:page.click("#export")
    print(d.value.suggested_filename)
    page.click("#lab button:nth-child(3)")
    page.click("#lab button:nth-child(4)")
    assert page.inner_text("#wallet")=="Connect Wallet"
    assert page.inner_text("#lab code")!=dj
