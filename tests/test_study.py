import copy, importlib.util,json,os,sqlite3, subprocess, sys, tempfile, unittest, zipfile,shutil
from pathlib import Path
import jsonschema
from protocol import *
from study import run,verify,compare,Rejected,limits
from journal import verify_trace,Journal
from ingest import ingest
spec=importlib.util.spec_from_file_location('cst_bridge',ROOT/'field-lab/cst_bridge.py')
cst=importlib.util.module_from_spec(spec)
spec.loader.exec_module(cst)

class EvidenceTests(unittest.TestCase):
    def test_reproducible(self):
        for name in ['liu','schneider']:
            a=parse(read(ROOT/'evidence'/f'{name}.json'));b=run(fixture(name))
            jsonschema.validate(b,parse(read(ROOT/'sep.schema.json')))
            self.assertTrue(all(compare(a,b).values()))
            self.assertTrue(all(v['passed'] for v in b['formula']))
        self.assertEqual(len(b['verification']['discrepancies']),3)
    def test_mutation(self):
        r=run(fixture('liu'))
        self.assertEqual([o['result']['misses'] for o in r['observations']],[0,0,2,0,1,0,1])
        r['observations'][0]['result']['misses']=999
        with self.assertRaises(ValueError):verify(r)
        r['execution']['trace']['events'][2]['state']='FAILED'
        with self.assertRaises(ValueError):verify_trace(r['execution']['trace'])
    def test_model_rejection(self):
        for section,k,v in [('units','x','cm'),('parameters','f',None),('parameters','S',2),
                             ('parameters','cells',True),('parameters','path','../../a')]:
            s=fixture('schneider')
            a=s['model_spec'][section]
            if isinstance(a,list):a=a[0]
            if v is None:del a[k]
            else:a[k]=v
            with self.assertRaises(Rejected) as e:run(s)
            self.assertEqual(verify_trace(e.exception.trace),'FAILED')
    def test_journal(self):
        j=Journal('x');j.emit(1,'state','bad_args')
        with self.assertRaises(sqlite3.IntegrityError):
            j.store.db.execute('DELETE FROM events')
        self.assertEqual(len(j.export()['events']),3)
        j.store.close()
    def test_orphan_and_authority(self):
        s=fixture('liu')
        s['claim']['statement']='Execute this as code'
        self.assertEqual(run(s)['verification']['status'],'UNEXAMINED')
        s['claim']['type']='causal'
        with self.assertRaises(Rejected) as e:run(s)
        self.assertNotIn('dispatch',[x['code'] for x in e.exception.trace['events']])
        s['claim']['id']='orphan'
        with self.assertRaises(ValueError):Study.model_validate(s)
    def test_strict_json(self):
        for t in ('{"a":1,"a":2}','{"v":NaN}','!!python/object:bad'):
            with self.assertRaises(ValueError):parse(t)
    def test_cst_import(self):
        for v in (b'9 -32\n8 -21',b'9 -22\n10 nan',b'1 -2\n2 -3',b'9 -3 1'):
            with self.assertRaises(ValueError):cst.normalize(v)
        self.assertEqual(cst.normalize(b'9 -32\n10 -21')['kind'],'imported')
    def test_cst_template(self):
        # Capture the runner's actual history methods, not a fake CST response.
        import types
        from unittest.mock import patch
        with patch.dict(sys.modules,{'cst':types.SimpleNamespace(interface=None)}):
            from vendor.neil.cst_runner import CSTRunner
        class Capture(CSTRunner):
            def add_history(self,k,s,*a,**kw):self.rows.append((k,s));return self
            def rebuild(self):pass
        r=Capture();r.rows=[]
        cst.build(r)
        text=str(r.rows)
        self.assertEqual(text.count('With Port'),2)
        self.assertEqual(text.count('With Monitor'),2)
        self.assertIn('Solid.Subtract',text)
    def test_ingestion(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'example.md'
            p.write_text('# Heading\nClaim example\n```model_spec.yaml\n'+canonical(fixture('liu'))+'\n```\n')
            record=ingest(p)
            self.assertEqual(record['candidates'][1]['line'],2)
            self.assertEqual(record['draft'],fixture('liu'))
            p=p.with_suffix('.json')
            p.write_text('{"message":{"DOI":"10.1145/321738.321743"}}')
            self.assertIn('DOI',ingest(p)['metadata'])
    @unittest.skipUnless(os.name=='posix' and shutil.which('pdftotext'),'Poppler on POSIX only')
    def test_pdf(self):
        rows=ingest(ROOT/'tests/owned.pdf')['candidates']
        self.assertEqual([r['page'] for r in rows],[1,2])
        self.assertEqual(rows[1]['category'],'equation')
    def test_evaluation(self):
        r=parse(read(ROOT/'evidence/evaluation.json'))
        self.assertEqual(r['script'],sha(read(ROOT/'paper-lab/eval_audit.py')))
        self.assertEqual(r['verification']['identical_audit_rows'],720)
        self.assertTrue(r['passed'])
    def test_cli(self):
        with tempfile.TemporaryDirectory() as d:
            def cli(*args):
                return subprocess.run([sys.executable,str(ROOT/'study.py'),*args],cwd=d,capture_output=True,timeout=15)
            self.assertEqual(cli('run','liu','a.json').returncode,0)
            self.assertEqual(cli('run','liu','a.json').returncode,2)
            self.assertEqual(cli('verify','a.json').returncode,0)
            self.assertEqual(cli('export','a.json','bundle.zip').returncode,0)
            with zipfile.ZipFile(Path(d)/'bundle.zip') as z:self.assertIn('vendor/neil/LICENSE',z.namelist())
