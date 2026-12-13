"""Local unit tests. No network, no validator or signing claims."""
import json
from types import SimpleNamespace as Obj
from pathlib import Path
from unittest import TestCase, main

def identity(fn):
    return fn

class Mapping(dict):
    pass

gl = Obj(Contract=object, public=Obj(view=identity, write=identity),
         vm=Obj(UserError=ValueError), message=Obj(sender_address="0x"+"1"*40),
         nondet=Obj(web=Obj()), eq_principle=Obj())
source = Path("sidecut.py").read_text().replace("from genlayer import *", "")
env = dict(gl=gl, TreeMap=Mapping, u256=int)
exec(source, env)

class Boundaries(TestCase):
    def setUp(self):
        gl.message.sender_address="0x"+"1"*40
        self.c=env['Sidecut']()
        self.c.shows={}
        self.c.book("Late night","0x"+"2"*40,60,1)
        gl.message.sender_address="0x"+"2"*40
        self.before=self.c.read(1)
        def compare(fn):
            first,second=fn(),fn()
            if first!=second:
                raise ValueError("mismatch")
            return first
        gl.eq_principle.strict_eq=compare

    def feed(self,*lengths):
        it=iter(lengths)
        def get(url):
            rows=[dict(trackId=i,kind="song",artistName="A",trackName="B",
                       trackTimeMillis=next(it)) for i in [2,1]]
            return Obj(status=200,body=json.dumps(dict(results=rows,resultCount=2)))
        gl.nondet.web.get=get

    def test_disagreement(self):
        self.feed(30000,30000,30001,30000)
        with self.assertRaisesRegex(ValueError,"mismatch"):
            self.c.cut(1,0,"1,2")
        self.assertEqual(self.before,self.c.read(1))

    def test_outage(self):
        for response in [Obj(status=503),Obj(status=200,body="not JSON")]:
            gl.nondet.web.get=lambda url:response
            with self.assertRaises(ValueError):
                self.c.cut(1,0,"1,2")
            self.assertEqual(self.before,self.c.read(1))

    def test_exact_fit(self):
        self.feed(40000,20000,40000,20000)
        self.c.cut(1,0,"1,2")
        s=json.loads(self.c.read(1))
        self.assertEqual(s['state'],'LOCKED')
        self.assertEqual(s['takes'][0]['tracks'][0][3],20000)

    def test_bad_requests(self):
        for rev,ids in [(1,'1,2'),(0,'1,1'),(0,''),(0,'01,2')]:
            with self.assertRaises(ValueError):
                self.c.cut(1,rev,ids)
        self.assertEqual(self.before,self.c.read(1))

if __name__ == "__main__":
    main()
