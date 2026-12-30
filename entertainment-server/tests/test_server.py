import asyncio
import json
import tempfile
import unittest
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from server import Config,create_app

USER="a"*32
MOVIE="b"*32
SHOW="c"*32
EP="d"*32
ALBUM="e"*32
PHOTO="f"*32
VIDEO="2"*32
OTHER="1"*32
ORIGIN="https://tv.example.test"
TOKEN="pair-test-"+"x"*32

def item(id,name,typ,tmdb):
    return {"Id":id,"Name":name,"Type":typ,"ProviderIds":{"Tmdb":tmdb},"RunTimeTicks":72000000000,"UserData":{"PlayedPercentage":40}}

class GatewayTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.calls=[]
        self.broken=False
        self.requested=False
        cfg=Config({"TV_PAIR_TOKEN":TOKEN,"TV_SESSION_SECRET":"secret-"+"y"*32,"TV_ORIGIN":ORIGIN,
          "JELLYFIN_URL":"http://jelly","JELLYFIN_TOKEN":"j-test","JELLYFIN_USER_ID":USER,
          "SEERR_URL":"http://seerr","SEERR_API_KEY":"s-test","SEERR_USER_ID":"7","ENABLE_MEDIA_REQUESTS":"1",
          "IMMICH_URL":"http://immich","IMMICH_API_KEY":"i-test","IMMICH_ALLOWED_ALBUMS":ALBUM,
          "OPENAI_API_KEY":"ai-test","OPENAI_TEXT_MODEL":"test-text","OPENAI_REALTIME_MODEL":"test-voice","ENABLE_CLOUD_AI":"1",
          "WATCHLIST_FILE":str(Path(self.temp.name)/"watch.json")})
        def handler(r):
            path=r.url.path;host=r.url.host;self.calls.append((host,path,r.method))
            if host=="jelly":
                self.assertEqual(r.headers["X-Emby-Token"],"j-test")
                if path=="/Items":
                    if self.broken:return httpx.Response(503)
                    return httpx.Response(200,json={"Items":[item(MOVIE,"Owned film","Movie","11"),item(SHOW,"Owned show","Series","33")],"TotalRecordCount":2})
                if path=="/Items/Resume":return httpx.Response(200,json={"Items":[item(MOVIE,"Owned film","Movie","11")]})
                if path.startswith("/Users/"+USER+"/Items/"):
                    it=path.rsplit("/",1)[1]
                    v={MOVIE:item(MOVIE,"Owned film","Movie","11"),SHOW:item(SHOW,"Owned show","Series","33"),EP:item(EP,"Episode","Episode","44")}.get(it)
                    return httpx.Response(200,json=v) if v else httpx.Response(404)
                if path=="/Shows/"+SHOW+"/Episodes":return httpx.Response(200,json={"Items":[item(EP,"Episode","Episode","44")],"TotalRecordCount":1})
                if path=="/Videos/"+MOVIE+"/stream":
                    return httpx.Response(206,stream=httpx.ByteStream(b"123"),headers={"Content-Type":"video/mp4","Content-Range":"bytes 0-2/3","Accept-Ranges":"bytes"})
                if path.startswith("/Sessions/Playing"):return httpx.Response(204)
            if host=="seerr":
                self.assertEqual(r.headers["X-Api-Key"],"s-test")
                if "discover" in path or path.endswith("/search"):
                    return httpx.Response(200,json={"results":[{"id":11,"title":"Owned film","mediaType":"movie","mediaInfo":{"status":5}},{"id":22,"title":"Missing film","mediaType":"movie","mediaInfo":{"status":2 if self.requested else 1}}],"totalPages":2})
                if path=="/api/v1/tv/55":return httpx.Response(200,json={"id":55,"name":"Missing series","seasons":[{"seasonNumber":1,"name":"Season 1"},{"seasonNumber":2,"name":"Season 2"}],"mediaInfo":{"status":1}})
                if path=="/api/v1/movie/22":return httpx.Response(200,json={"id":22,"title":"Missing film","mediaInfo":{"status":2 if self.requested else 1}})
                if path=="/api/v1/request":
                    self.assertEqual(json.loads(r.content)["userId"],7)
                    self.requested=True;return httpx.Response(201,json={"id":12})
            if host=="immich":
                self.assertEqual(r.headers["x-api-key"],"i-test")
                if path=="/api/albums":return httpx.Response(200,json=[{"id":ALBUM,"albumName":"Shared","assetCount":1},{"id":OTHER,"albumName":"Private"}])
                if path=="/api/albums/"+ALBUM:return httpx.Response(200,json={"assets":[{"id":PHOTO,"type":"IMAGE"},{"id":VIDEO,"type":"VIDEO"}]})
                if path=="/api/assets/"+VIDEO+"/video/playback":return httpx.Response(206,stream=httpx.ByteStream(b"vid"),headers={"Content-Type":"video/mp4","Content-Range":"bytes 0-2/3"})
                if path=="/api/assets/"+PHOTO+"/thumbnail":return httpx.Response(200,content=b"image",headers={"content-type":"image/jpeg"})
            if host=="api.openai.com":
                self.assertEqual(r.headers["Authorization"],"Bearer ai-test")
                if path=="/v1/responses":
                    data=json.loads(r.content);self.assertFalse(data["store"]);self.assertNotIn("j-test",r.content.decode())
                    return httpx.Response(200,json={"output":[{"type":"message","content":[{"type":"output_text","text":"Try Owned film."}]}]})
                if path=="/v1/realtime/calls":return httpx.Response(200,content=b"v=0\r\n")
            return httpx.Response(404)
        app=create_app(cfg,httpx.MockTransport(handler))
        self.client=httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url=ORIGIN,headers={"Origin":ORIGIN})
    async def asyncTearDown(self):
        await self.client.aclose();self.temp.cleanup()
    async def pair(self):
        r=await self.client.post("/ent-api/session",json={"token":TOKEN});self.assertEqual(r.status_code,200,r.text)
        self.assertIn("HttpOnly",r.headers["set-cookie"]);self.assertIn("Secure",r.headers["set-cookie"])
    async def test_auth_and_origin(self):
        self.assertEqual((await self.client.get("/ent-api/catalog")).status_code,401)
        self.assertEqual((await self.client.post("/ent-api/session",json={"token":"wrong"})).status_code,401)
        await self.pair()
        r=await self.client.post("/ent-api/watchlist",json={"id":"movie:11","saved":True},headers={"Origin":"https://other.test"})
        self.assertEqual(r.status_code,403)
        self.assertEqual((await self.client.get("/ent-api/health")).status_code,200)
        self.assertEqual((await self.client.post("/ent-api/logout")).status_code,200)
        self.assertEqual((await self.client.get("/ent-api/health")).status_code,401)
    async def test_catalog_and_watchlist(self):
        await self.pair()
        r=await self.client.get("/ent-api/catalog?kind=movie");self.assertEqual(r.status_code,200,r.text)
        data=r.json();self.assertEqual({i["id"]:i["state"] for i in data["items"]},{"movie:11":"available","movie:22":"requestable"})
        self.assertTrue(data["next"])
        self.assertEqual((await self.client.post("/ent-api/watchlist",json={"id":"movie:22","saved":True})).json()["watchlist"],["movie:22"])
        r=await self.client.get("/ent-api/catalog?kind=movie&tab=watchlist");self.assertEqual(r.json()["items"][0]["id"],"movie:22")
        r=await self.client.get("/ent-api/catalog?tab=library");self.assertEqual(len(r.json()["items"]),2)
    async def test_failed_library_is_not_missing(self):
        self.broken=True;await self.pair()
        r=await self.client.get("/ent-api/catalog?kind=movie")
        self.assertEqual([i["state"] for i in r.json()["items"]],["unknown","unknown"])
        self.assertFalse(r.json()["libraryChecked"])
    async def test_requests_confirm_and_deduplicate(self):
        await self.pair()
        self.assertEqual((await self.client.post("/ent-api/request",json={"id":"movie:22","confirm":False})).status_code,400)
        self.assertEqual((await self.client.post("/ent-api/request",json={"id":"movie:11","confirm":True})).status_code,409)
        self.assertEqual((await self.client.post("/ent-api/request",json={"id":"movie:22","confirm":True})).json()["state"],"pending")
        self.assertEqual((await self.client.post("/ent-api/request",json={"id":"movie:22","confirm":True})).status_code,409)
        self.assertEqual(sum(m=="POST" and p=="/api/v1/request" for h,p,m in self.calls),1)
    async def test_resume_episodes_stream(self):
        await self.pair()
        self.assertEqual((await self.client.get("/ent-api/resume")).json()["items"][0]["progress"],.4)
        self.assertEqual((await self.client.get("/ent-api/episodes/"+SHOW)).json()["items"][0]["jellyfinId"],EP)
        stream=await self.client.get("/ent-api/stream/"+MOVIE,headers={"Range":"bytes=0-2"})
        self.assertEqual(stream.status_code,206,stream.text);self.assertEqual(stream.content,b"123")
        self.assertEqual((await self.client.get("/ent-api/stream/"+OTHER)).status_code,502)
        self.assertEqual((await self.client.post("/ent-api/progress",json={"id":MOVIE,"position":12,"event":"progress"})).status_code,200)
    async def test_photos_allowlist(self):
        await self.pair()
        r=await self.client.get("/ent-api/albums");self.assertEqual([x["id"] for x in r.json()["items"]],[ALBUM])
        self.assertEqual((await self.client.get("/ent-api/albums/"+OTHER)).status_code,404)
        self.assertEqual((await self.client.get("/ent-api/photo/"+OTHER+"?album="+ALBUM)).status_code,404)
        r=await self.client.get("/ent-api/photo/"+PHOTO+"?album="+ALBUM);self.assertEqual(r.content,b"image");self.assertEqual(r.headers["cache-control"],"private, no-store")
    async def test_season_request_and_video(self):
        await self.pair()
        detail=await self.client.get("/ent-api/title/show:55")
        self.assertEqual([s["number"] for s in detail.json()["seasons"]],[1,2])
        self.assertEqual((await self.client.post("/ent-api/request",json={"id":"show:55","seasons":[9],"confirm":True})).status_code,400)
        self.assertEqual((await self.client.post("/ent-api/request",json={"id":"show:55","seasons":[2],"confirm":True})).status_code,200)
        videos=await self.client.get("/ent-api/albums/"+ALBUM)
        self.assertTrue(any(x["type"]=="VIDEO" for x in videos.json()["items"]))
        response=await self.client.get("/ent-api/photo-video/"+VIDEO+"?album="+ALBUM,headers={"Range":"bytes=0-2"})
        self.assertEqual(response.status_code,206);self.assertEqual(response.content,b"vid")
        self.assertEqual((await self.client.get("/ent-api/photo-video/"+PHOTO+"?album="+ALBUM)).status_code,404)
    async def test_cloud_text_and_voice(self):
        await self.pair()
        r=await self.client.post("/ent-api/ask",json={"query":"What should I watch?","candidates":["movie:11","movie:22"]})
        self.assertEqual(r.json()["text"],"Try Owned film.")
        self.assertEqual((await self.client.post("/ent-api/voice",content=b"not sdp")).status_code,400)
        self.assertEqual((await self.client.post("/ent-api/voice",content=b"v=0\r\n")).content,b"v=0\r\n")

if __name__=="__main__":unittest.main()
