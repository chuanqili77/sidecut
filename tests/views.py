"""Public UI checks. Controlled account events only. No transaction signing."""
import os, json
from playwright.sync_api import sync_playwright, expect

url="https://chuanqili77.github.io/sidecut/#2"
fixture="""([dj,producer])=>{
window.calls=[]
function adapter(brand){
 const listeners=new Map()
 let accounts=[dj],network='0xf22f'
 return {brand,on:(k,f)=>listeners.set(k,f),removeListener:k=>listeners.delete(k),
 emit(k,v){if(k==='accountsChanged')accounts=v;if(k==='chainChanged')network=v;listeners.get(k)?.(v)},
 async request({method}){
 calls.push(method)
 if(method==='eth_requestAccounts'&&window.decline)throw Error('declined')
 if(['eth_accounts','eth_requestAccounts'].includes(method))return accounts
 if(method==='eth_chainId')return network
 if(method==='wallet_switchEthereumChain'){this.emit('chainChanged','0xf22f');return}
 throw Error('No signing in UI checks')
 }}
}
window.one=adapter('MetaMask')
window.two=adapter('OKX Wallet')
window.offer=p=>dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info:{uuid:p.brand,name:p.brand},provider:p}}))
offer(one)
}"""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROME"),proxy={"server":os.environ["HTTPS_PROXY"]} if os.getenv("HTTPS_PROXY") else None)
    for width,height in [(1440,960),(390,844)]:
        page=browser.new_page(viewport={"width":width,"height":height},ignore_https_errors=bool(os.getenv("WORKSPACE_PROXY")))
        page.set_default_timeout(60000)
        page.on("pageerror",lambda err:print(str(err)[:160]))
        page.on("requestfailed",lambda r:print(r.url,r.failure))
        page.goto(url,timeout=100000)
        print(width,page.title(),flush=True)
        page.wait_for_selector('#export',timeout=90000)
        assert page.inner_text("h1")=="Blue Hour FM"
        def shot(label):
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.screenshot(path=f"evidence/{label}-{width}.jpg",quality=88,full_page=True)
        assert "View receipt" in page.inner_text(".notes")
        shot("guest")
        page.locator("summary").last.click()
        assert page.locator(".history a:visible").count()==2
        with page.expect_download() as d:page.click("#export")
        assert "06:08.026" in d.value.path().read_text()
        page.locator("summary").last.click()
        page.click("#wallet")
        assert 'No wallet' in page.inner_text('#panel')
        page.click("#close")
        owner,dj=page.locator('.notes code').all_text_contents()
        page.evaluate(fixture,[dj,owner])
        assert page.evaluate("calls.length")==0
        page.evaluate("window.decline=true")
        page.click("#wallet")
        expect(page.locator("#wallet")).to_have_text("Connect Wallet")
        assert page.evaluate("calls.filter(x=>x==='eth_requestAccounts').length")==1
        page.evaluate("window.decline=false")
        page.click("#wallet")
        def connected(a):
            expect(page.locator("#wallet")).to_contain_text(a[:6]+"…"+a[-4:])
            assert not page.is_visible("dialog")
        connected(dj)
        assert "Assigned DJ" in page.inner_text(".notes")
        page.evaluate("one.emit('accountsChanged',["+json.dumps(owner)+"])")
        connected(owner)
        assert "Producer" in page.inner_text(".notes")
        page.evaluate("one.emit('chainChanged','0x1')")
        assert page.is_disabled("#new")
        assert page.is_visible("#switch")
        page.click("#switch")
        connected(owner)
        assert not page.is_disabled("#new")
        page.click("#new")
        page.fill("#title","Morning radio")
        page.fill("#dj",dj)
        page.click("form .primary")
        assert owner in page.inner_text("#panel")
        assert "61999" in page.inner_text("#panel")
        assert dj in page.inner_text("#panel")
        shot("review")
        page.click("#close")
        page.evaluate("one.emit('accountsChanged',[])")
        expect(page.locator("#wallet")).to_have_text("Connect Wallet")
        page.evaluate("""()=>{offer(one);offer(two);offer(two);window.okxwallet=two;window.ethereum=two}""")
        page.click("#wallet")
        assert page.locator('#panel button').all_text_contents()==['MetaMask','OKX Wallet']
        shot("picker")
        page.locator("#panel button").last.click()
        connected(dj)
        page.evaluate("one.emit('chainChanged','0x1')")
        assert not page.is_disabled("#new")
        page.click("#wallet")
        assert dj in page.inner_text('#panel')
        assert "OKX Wallet" in page.inner_text('#panel')
        page.wait_for_function('document.querySelector("#balance")?.textContent.includes("GEN")')
        shot("account")
        page.click("#out")
        assert page.evaluate("localStorage.getItem('sidecut-wallet')")==None
        page.add_init_script("("+fixture+")("+json.dumps([dj,owner])+");addEventListener('eip6963:requestProvider',()=>offer(two))")
        page.reload(timeout=90000)
        page.wait_for_timeout(900)
        expect(page.locator("#wallet")).to_have_text("Connect Wallet")
        assert page.evaluate("calls.length")==0
        print(width,"passed",flush=True)
        page.close()
