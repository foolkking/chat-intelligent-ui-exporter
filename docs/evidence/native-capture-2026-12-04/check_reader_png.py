import io, json, os, re, uuid, zipfile, hashlib
from pathlib import Path
from test_auth import auth_client, owner_login
from test_reader_extension import paired, EXT, drive_analysis, commit
from app.core import auth_middleware
from app.models.message import Message
from app.models.message_version import MessageVersion
from app.models.attachment import Attachment, MessageVersionAttachment

def test_png_survives_extension_import(paired):
    c, h, _ = paired
    raw = Path(os.environ['READER_TEST_SCREENSHOT_ZIP']).read_bytes()
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        head = json.loads(z.read('manifest.json'))
        images = [a['path'] for a in head['assets'] if a['kind'] == 'image']
        assert images
        pictures = [z.read(p) for p in images]
    ids, decisions = [], []
    for expected in ('new','unchanged'):
        response = c.post(EXT+'/imports', files={'files':('reader.zip',raw,'application/zip')}, headers={**h,'Idempotency-Key': str(uuid.uuid4())})
        assert response.status_code == 201, response.text
        iid = response.json()['id']; drive_analysis(); status = c.get(EXT+'/imports/'+iid, headers=h).json()
        review = status['review']; assert review['action'] == expected, status
        ids.append(commit(c,h,iid,review)); receipt = c.get(EXT+'/imports/'+iid,headers=h).json(); assert receipt['status'] == 'committed'
        decisions.append(receipt['result']['action'])
    assert ids[0] == ids[1]
    with auth_middleware.SessionLocal() as db:
        records = db.query(Attachment).filter_by(conversation_id=uuid.UUID(ids[0])).all()
        assert len(records) == len(images)
        rows = db.query(MessageVersion).join(Message, Message.current_version_id==MessageVersion.id).filter(Message.conversation_id==uuid.UUID(ids[0])).all()
        image_ids = [a.id for a in records]; bodies = '\n'.join(row.display_text for row in rows)
        for aid in image_ids:
            assert db.query(MessageVersionAttachment).filter_by(attachment_id=aid).count() == 1
            assert re.search(r'!\[[^\]]*\]\(cr-asset://'+str(aid)+r'\)', bodies), 'committed image missing from display Markdown'
    assert owner_login(c).status_code == 200
    readback = [c.get('/api/attachments/'+str(aid)+'/content') for aid in image_ids]
    assert all(x.status_code==200 and x.headers['content-type'].split(';')[0]=='image/png' for x in readback)
    assert sorted(hashlib.sha256(x.content).hexdigest() for x in readback)==sorted(hashlib.sha256(b).hexdigest() for b in pictures)
    print(json.dumps({'canonical_image_references':len(images),'bytes':[len(b) for b in pictures], 'receipts':decisions,'inline_http': [r.status_code for r in readback], 'verified_png_bytes':True}))
