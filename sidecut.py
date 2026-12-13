# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *
import json

SOURCE = "https://itunes.apple.com/lookup?id="


def lookup(ids: list[str]) -> str:
    response = gl.nondet.web.get(SOURCE + ",".join(ids))
    if response.status != 200:
        raise gl.vm.UserError("Catalogue unavailable")
    data = json.loads(response.body)
    rows = {}
    for item in data["results"]:
        key = str(item["trackId"])
        duration = item["trackTimeMillis"]
        artist = item["artistName"]
        title = item["trackName"]
        if (key not in ids or key in rows or item["kind"] != "song"
                or type(duration) != int or not 0 < duration <= 86400000
                or not isinstance(artist, str) or not isinstance(title, str)
                or not artist.strip() or not title.strip() or max(len(artist), len(title)) > 300):
            raise gl.vm.UserError("Invalid track metadata")
        rows[key] = [key, artist, title, duration]
    if len(rows) != len(ids) or data["resultCount"] != len(ids):
        raise gl.vm.UserError("Song missing from US catalogue")
    return json.dumps([rows[key] for key in ids])


class Sidecut(gl.Contract):
    shows: TreeMap[str, str]
    count: u256

    def __init__(self):
        self.count = u256(0)

    @gl.public.view
    def read(self, number: int) -> str:
        if number == 0:
            return str(self.count)
        return self.shows[str(number)]

    @gl.public.write
    def book(self, title: str, dj: str, seconds: int, number: int) -> None:
        owner = str(gl.message.sender_address).lower()
        dj = dj.lower()
        title = title.strip()
        if number != int(self.count) + 1:
            raise gl.vm.UserError("Slot taken. Refresh schedule")
        if (len(dj) != 42 or not dj.startswith("0x") or dj == owner or dj == "0x" + "0"*40
                or any(c not in "0123456789abcdef" for c in dj[2:])):
            raise gl.vm.UserError("Assign another wallet")
        if not 60 <= seconds <= 7200 or not 1 <= len(title) <= 64 or not title.isprintable():
            raise gl.vm.UserError("Invalid slot")
        self.shows[str(number)] = json.dumps({
            "number": number, "title": title, "dj": dj, "producer": owner,
            "limit": seconds * 1000, "state": "OPEN", "takes": []})
        self.count = u256(number)

    @gl.public.write
    def cut(self, number: int, revision: int, songs: str) -> None:
        show = json.loads(self.shows[str(number)])
        if show["dj"] != str(gl.message.sender_address).lower():
            raise gl.vm.UserError("Assigned DJ only")
        if show["state"] == "LOCKED" or len(show["takes"]) != revision:
            raise gl.vm.UserError("Locked or stale take")
        ids = songs.split(",")
        if (not 2 <= len(ids) <= 10 or len(set(ids)) != len(ids)
                or any(not 1 <= len(i) <= 12 or i[0] == "0" or not i.isascii() or not i.isdigit() for i in ids)):
            raise gl.vm.UserError("Supply 2 to 10 distinct song IDs")
        if any(t["ids"] == songs for t in show["takes"]):
            raise gl.vm.UserError("Revise the track list")

        def verify() -> str:
            return lookup(ids)

        tracks = json.loads(gl.eq_principle.strict_eq(verify))
        total = sum(row[3] for row in tracks)
        show["state"] = "LOCKED" if total <= show["limit"] else "OVERRUN"
        show["takes"].append({"ids": songs, "tracks": tracks, "total": total})
        self.shows[str(number)] = json.dumps(show)
