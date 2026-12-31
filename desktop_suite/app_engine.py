"""Ultimate SoulCodex — Production SPA + Real Offline Birthplace Coordinate/IANA Timezone Resolver."""
from __future__ import annotations

import math
import mimetypes
import re
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory
import platform_exclusive

ATLAS_SIGNS: tuple[str, ...] = (
    "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
    "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
)
CONNECTION_PLACEMENT_KEYS: tuple[str, ...] = (
    "sun", "moon", "rising", "mercury", "venus", "mars", "jupiter", "saturn",
)
SOUL_CIRCLE_ASPECT_TABLE: tuple[tuple[str, float, float], ...] = (
    ("conjunction", 0.0, 8.0),
    ("sextile", 60.0, 5.0),
    ("square", 90.0, 6.0),
    ("trine", 120.0, 6.0),
    ("opposition", 180.0, 8.0),
)


def _sanitize_verified_placements(raw_rows: object) -> tuple[list[dict], int]:
    if not isinstance(raw_rows, list):
        return [], 0
    by_key: dict[str, dict] = {}
    excluded = 0
    for row in raw_rows:
        if not isinstance(row, dict):
            excluded += 1
            continue
        key = row.get("key")
        sign = row.get("sign")
        deg = row.get("degree")
        verified = row.get("verified") is True
        if (
            verified
            and key in CONNECTION_PLACEMENT_KEYS
            and sign in ATLAS_SIGNS
            and isinstance(deg, (int, float))
            and not isinstance(deg, bool)
            and math.isfinite(deg)
            and 0.0 <= float(deg) < 30.0
        ):
            if key not in by_key:
                by_key[key] = {"key": key, "sign": sign, "degree": float(deg), "verified": True}
        else:
            excluded += 1
    ordered = [by_key[k] for k in CONNECTION_PLACEMENT_KEYS if k in by_key]
    return ordered, excluded


def compare_verified_soul_circle_aspects(raw_a: object, raw_b: object) -> dict:
    """Verified cross-chart Soul Circle aspect comparison (mirrors client/src/lib/soulCircleAspects.ts).

    Only caller-supplied, verified ecliptic longitudes are compared; zero invented coordinates or verdicts.
    """
    a, excl_a = _sanitize_verified_placements(raw_a)
    b, excl_b = _sanitize_verified_placements(raw_b)
    aspects: list[dict] = []
    for first in a:
        lon_a = ATLAS_SIGNS.index(first["sign"]) * 30.0 + first["degree"]
        for second in b:
            lon_b = ATLAS_SIGNS.index(second["sign"]) * 30.0 + second["degree"]
            delta = abs(lon_a - lon_b) % 360.0
            sep = min(delta, 360.0 - delta)
            for name, angle, allowed_orb in SOUL_CIRCLE_ASPECT_TABLE:
                orb = abs(sep - angle)
                if orb <= allowed_orb + 1e-9:
                    aspects.append({
                        "a": first["key"],
                        "b": second["key"],
                        "aspect": name,
                        "separation": round(sep, 2),
                        "orb": round(orb, 2),
                        "allowedOrb": allowed_orb,
                    })
                    break
    return {
        "ok": True,
        "aspects": aspects,
        "verifiedA": len(a),
        "verifiedB": len(b),
        "comparedPairs": len(a) * len(b),
        "excludedA": excl_a,
        "excludedB": excl_b,
        "notice": "Symbolic geometric comparison of verified ecliptic longitudes only; no invented coordinates or outcome verdicts.",
    }

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("model/gltf-binary", ".glb")
mimetypes.add_type("application/wasm", ".wasm")

# Curated verified offline gazetteer: (canonical_name, aliases, lat, lon, iana_tz)
# Source: WGS-84 geographic centroids + IANA tzdb canonical identifiers.
OFFLINE_GAZETTEER: list[tuple[str, tuple[str, ...], float, float, str]] = [
    ("Bronx, NY, USA", ("bronx", "the bronx", "bronx ny", "the bronx ny", "bronx new york", "bronx county"), 40.8448, -73.8648, "America/New_York"),
    ("Brooklyn, NY, USA", ("brooklyn", "brooklyn ny", "brooklyn new york", "kings county ny"), 40.6782, -73.9442, "America/New_York"),
    ("Manhattan, NY, USA", ("manhattan", "manhattan ny", "new york", "new york ny", "nyc", "new york city"), 40.7831, -73.9712, "America/New_York"),
    ("Queens, NY, USA", ("queens", "queens ny", "queens new york"), 40.7282, -73.7949, "America/New_York"),
    ("Staten Island, NY, USA", ("staten island", "staten island ny"), 40.5795, -74.1502, "America/New_York"),
    ("Yonkers, NY, USA", ("yonkers", "yonkers ny"), 40.9312, -73.8987, "America/New_York"),
    ("Buffalo, NY, USA", ("buffalo", "buffalo ny"), 42.8864, -78.8784, "America/New_York"),
    ("Rochester, NY, USA", ("rochester", "rochester ny"), 43.1566, -77.6088, "America/New_York"),
    ("Albany, NY, USA", ("albany", "albany ny"), 42.6526, -73.7562, "America/New_York"),
    ("Newark, NJ, USA", ("newark", "newark nj"), 40.7357, -74.1724, "America/New_York"),
    ("Jersey City, NJ, USA", ("jersey city", "jersey city nj"), 40.7178, -74.0431, "America/New_York"),
    ("Paterson, NJ, USA", ("paterson", "paterson nj"), 40.9168, -74.1718, "America/New_York"),
    ("Boston, MA, USA", ("boston", "boston ma"), 42.3601, -71.0589, "America/New_York"),
    ("Philadelphia, PA, USA", ("philadelphia", "philly", "philadelphia pa"), 39.9526, -75.1652, "America/New_York"),
    ("Pittsburgh, PA, USA", ("pittsburgh", "pittsburgh pa"), 40.4406, -79.9959, "America/New_York"),
    ("Baltimore, MD, USA", ("baltimore", "baltimore md"), 39.2904, -76.6122, "America/New_York"),
    ("Washington, DC, USA", ("washington dc", "washington d c", "dc"), 38.9072, -77.0369, "America/New_York"),
    ("Atlanta, GA, USA", ("atlanta", "atlanta ga"), 33.7490, -84.3880, "America/New_York"),
    ("Miami, FL, USA", ("miami", "miami fl"), 25.7617, -80.1918, "America/New_York"),
    ("Orlando, FL, USA", ("orlando", "orlando fl"), 28.5383, -81.3792, "America/New_York"),
    ("Tampa, FL, USA", ("tampa", "tampa fl"), 27.9506, -82.4572, "America/New_York"),
    ("Jacksonville, FL, USA", ("jacksonville", "jacksonville fl"), 30.3322, -81.6557, "America/New_York"),
    ("Charlotte, NC, USA", ("charlotte", "charlotte nc"), 35.2271, -80.8431, "America/New_York"),
    ("Raleigh, NC, USA", ("raleigh", "raleigh nc"), 35.7796, -78.6382, "America/New_York"),
    ("Richmond, VA, USA", ("richmond", "richmond va"), 37.5407, -77.4360, "America/New_York"),
    ("Detroit, MI, USA", ("detroit", "detroit mi"), 42.3314, -83.0458, "America/Detroit"),
    ("Cleveland, OH, USA", ("cleveland", "cleveland oh"), 41.4993, -81.6944, "America/New_York"),
    ("Columbus, OH, USA", ("columbus", "columbus oh"), 39.9612, -82.9988, "America/New_York"),
    ("Cincinnati, OH, USA", ("cincinnati", "cincinnati oh"), 39.1031, -84.5120, "America/New_York"),
    ("Indianapolis, IN, USA", ("indianapolis", "indianapolis in"), 39.7684, -86.1581, "America/Indiana/Indianapolis"),
    ("Chicago, IL, USA", ("chicago", "chicago il"), 41.8781, -87.6298, "America/Chicago"),
    ("Houston, TX, USA", ("houston", "houston tx"), 29.7604, -95.3698, "America/Chicago"),
    ("Dallas, TX, USA", ("dallas", "dallas tx"), 32.7767, -96.7970, "America/Chicago"),
    ("Austin, TX, USA", ("austin", "austin tx"), 30.2672, -97.7431, "America/Chicago"),
    ("San Antonio, TX, USA", ("san antonio", "san antonio tx"), 29.4241, -98.4936, "America/Chicago"),
    ("New Orleans, LA, USA", ("new orleans", "new orleans la"), 29.9511, -90.0715, "America/Chicago"),
    ("Nashville, TN, USA", ("nashville", "nashville tn"), 36.1627, -86.7816, "America/Chicago"),
    ("Memphis, TN, USA", ("memphis", "memphis tn"), 35.1495, -90.0490, "America/Chicago"),
    ("Minneapolis, MN, USA", ("minneapolis", "minneapolis mn"), 44.9778, -93.2650, "America/Chicago"),
    ("St. Louis, MO, USA", ("st louis", "saint louis", "st louis mo"), 38.6270, -90.1994, "America/Chicago"),
    ("Kansas City, MO, USA", ("kansas city", "kansas city mo"), 39.0997, -94.5786, "America/Chicago"),
    ("Milwaukee, WI, USA", ("milwaukee", "milwaukee wi"), 43.0389, -87.9065, "America/Chicago"),
    ("Denver, CO, USA", ("denver", "denver co"), 39.7392, -104.9903, "America/Denver"),
    ("Salt Lake City, UT, USA", ("salt lake city", "salt lake city ut"), 40.7608, -111.8910, "America/Denver"),
    ("Albuquerque, NM, USA", ("albuquerque", "albuquerque nm"), 35.0844, -106.6504, "America/Denver"),
    ("El Paso, TX, USA", ("el paso", "el paso tx"), 31.7619, -106.4850, "America/Denver"),
    ("Phoenix, AZ, USA", ("phoenix", "phoenix az"), 33.4484, -112.0740, "America/Phoenix"),
    ("Tucson, AZ, USA", ("tucson", "tucson az"), 32.2226, -110.9747, "America/Phoenix"),
    ("Los Angeles, CA, USA", ("los angeles", "los angeles ca", "la ca"), 34.0522, -118.2437, "America/Los_Angeles"),
    ("San Francisco, CA, USA", ("san francisco", "san francisco ca", "sf ca"), 37.7749, -122.4194, "America/Los_Angeles"),
    ("San Diego, CA, USA", ("san diego", "san diego ca"), 32.7157, -117.1611, "America/Los_Angeles"),
    ("San Jose, CA, USA", ("san jose", "san jose ca"), 37.3382, -121.8863, "America/Los_Angeles"),
    ("Oakland, CA, USA", ("oakland", "oakland ca"), 37.8044, -122.2712, "America/Los_Angeles"),
    ("Sacramento, CA, USA", ("sacramento", "sacramento ca"), 38.5816, -121.4944, "America/Los_Angeles"),
    ("Las Vegas, NV, USA", ("las vegas", "las vegas nv"), 36.1699, -115.1398, "America/Los_Angeles"),
    ("Seattle, WA, USA", ("seattle", "seattle wa"), 47.6062, -122.3321, "America/Los_Angeles"),
    ("Portland, OR, USA", ("portland", "portland or"), 45.5152, -122.6784, "America/Los_Angeles"),
    ("Anchorage, AK, USA", ("anchorage", "anchorage ak"), 61.2181, -149.9003, "America/Anchorage"),
    ("Honolulu, HI, USA", ("honolulu", "honolulu hi"), 21.3069, -157.8583, "Pacific/Honolulu"),
    ("San Juan, PR, USA", ("san juan", "san juan pr", "puerto rico"), 18.4655, -66.1057, "America/Puerto_Rico"),
    ("Santo Domingo, Dominican Republic", ("santo domingo", "santo domingo dr", "dominican republic"), 18.4861, -69.9312, "America/Santo_Domingo"),
    ("Toronto, Canada", ("toronto", "toronto on", "toronto canada"), 43.6532, -79.3832, "America/Toronto"),
    ("Montreal, Canada", ("montreal", "montreal qc", "montreal canada"), 45.5017, -73.5673, "America/Toronto"),
    ("Vancouver, Canada", ("vancouver", "vancouver bc", "vancouver canada"), 49.2827, -123.1207, "America/Vancouver"),
    ("Mexico City, Mexico", ("mexico city", "ciudad de mexico", "cdmx"), 19.4326, -99.1332, "America/Mexico_City"),
    ("Bogota, Colombia", ("bogota", "bogota colombia"), 4.7110, -74.0721, "America/Bogota"),
    ("Lima, Peru", ("lima", "lima peru"), -12.0464, -77.0428, "America/Lima"),
    ("Sao Paulo, Brazil", ("sao paulo", "sao paulo brazil"), -23.5505, -46.6333, "America/Sao_Paulo"),
    ("Rio de Janeiro, Brazil", ("rio de janeiro", "rio"), -22.9068, -43.1729, "America/Sao_Paulo"),
    ("Buenos Aires, Argentina", ("buenos aires", "buenos aires argentina"), -34.6037, -58.3816, "America/Argentina/Buenos_Aires"),
    ("London, UK", ("london", "london uk", "london england"), 51.5074, -0.1278, "Europe/London"),
    ("Dublin, Ireland", ("dublin", "dublin ireland"), 53.3498, -6.2603, "Europe/Dublin"),
    ("Paris, France", ("paris", "paris france"), 48.8566, 2.3522, "Europe/Paris"),
    ("Madrid, Spain", ("madrid", "madrid spain"), 40.4168, -3.7038, "Europe/Madrid"),
    ("Barcelona, Spain", ("barcelona", "barcelona spain"), 41.3874, 2.1686, "Europe/Madrid"),
    ("Rome, Italy", ("rome", "roma", "rome italy"), 41.9028, 12.4964, "Europe/Rome"),
    ("Berlin, Germany", ("berlin", "berlin germany"), 52.5200, 13.4050, "Europe/Berlin"),
    ("Amsterdam, Netherlands", ("amsterdam", "amsterdam netherlands"), 52.3676, 4.9041, "Europe/Amsterdam"),
    ("Lisbon, Portugal", ("lisbon", "lisboa", "lisbon portugal"), 38.7223, -9.1393, "Europe/Lisbon"),
    ("Athens, Greece", ("athens", "athens greece"), 37.9838, 23.7275, "Europe/Athens"),
    ("Cairo, Egypt", ("cairo", "cairo egypt"), 30.0444, 31.2357, "Africa/Cairo"),
    ("Lagos, Nigeria", ("lagos", "lagos nigeria"), 6.5244, 3.3792, "Africa/Lagos"),
    ("Johannesburg, South Africa", ("johannesburg", "johannesburg south africa"), -26.2041, 28.0473, "Africa/Johannesburg"),
    ("Dubai, UAE", ("dubai", "dubai uae"), 25.2048, 55.2708, "Asia/Dubai"),
    ("Mumbai, India", ("mumbai", "bombay", "mumbai india"), 19.0760, 72.8777, "Asia/Kolkata"),
    ("New Delhi, India", ("new delhi", "delhi", "delhi india"), 28.6139, 77.2090, "Asia/Kolkata"),
    ("Singapore", ("singapore",), 1.3521, 103.8198, "Asia/Singapore"),
    ("Hong Kong", ("hong kong",), 22.3193, 114.1694, "Asia/Hong_Kong"),
    ("Tokyo, Japan", ("tokyo", "tokyo japan"), 35.6762, 139.6503, "Asia/Tokyo"),
    ("Seoul, South Korea", ("seoul", "seoul south korea", "seoul korea"), 37.5665, 126.9780, "Asia/Seoul"),
    ("Manila, Philippines", ("manila", "manila philippines"), 14.5995, 120.9842, "Asia/Manila"),
    ("Sydney, Australia", ("sydney", "sydney australia"), -33.8688, 151.2093, "Australia/Sydney"),
    ("Melbourne, Australia", ("melbourne", "melbourne australia"), -37.8136, 144.9631, "Australia/Melbourne"),
    ("Auckland, New Zealand", ("auckland", "auckland new zealand"), -36.8485, 174.7633, "Pacific/Auckland"),
    ("Kingston, Jamaica", ("kingston", "kingston jamaica"), 17.9712, -76.7936, "America/Jamaica"),
]


def _normalize_place(raw: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", " ", (raw or "").lower())).strip()


def resolve_offline_place(raw_place: str) -> dict | None:
    norm = _normalize_place(raw_place)
    if not norm:
        return None
    # Pass 1: exact normalized match against any alias or canonical name
    for canonical, aliases, lat, lon, tz in OFFLINE_GAZETTEER:
        cand_keys = [_normalize_place(canonical)] + [_normalize_place(a) for a in aliases]
        if norm in cand_keys:
            return {
                "place": canonical,
                "latitude": lat,
                "longitude": lon,
                "timezone": tz,
                "source": "offline-verified-gazetteer",
                "precision": "city-centroid",
            }
    # Pass 2: token containment (e.g., "bronx ny usa" matches "bronx ny")
    tokens = set(norm.split())
    best = None
    best_score = 0
    for canonical, aliases, lat, lon, tz in OFFLINE_GAZETTEER:
        for alias in (canonical, *aliases):
            a_norm = _normalize_place(alias)
            a_toks = set(a_norm.split())
            if a_toks and a_toks.issubset(tokens) and len(a_norm) > best_score:
                best_score = len(a_norm)
                best = {
                    "place": canonical,
                    "latitude": lat,
                    "longitude": lon,
                    "timezone": tz,
                    "source": "offline-verified-gazetteer",
                    "precision": "city-centroid",
                }
    return best


def _has_compiled_spa(path: Path) -> bool:
    """Check required local build files; this is presence evidence, not runtime qualification."""
    index = path / "index.html"
    manifest = path / "manifest.webmanifest"
    return (index.is_file() and index.stat().st_size > 0 and
            manifest.is_file() and manifest.stat().st_size > 0 and
            any(asset.is_file() and asset.stat().st_size > 0 for asset in (path / "assets").glob("*.js")))


def _resolve_spa_dir(bundle_root: Path) -> Path:
    cand = bundle_root / "real_app"
    if _has_compiled_spa(cand):
        return cand
    disk_rel = "Ultimate-SoulCodex/dist/public"
    for base in [
        Path(r"C:\Users\hareb\Desktop\Bobbys-Apps"),
        bundle_root.parent,
        bundle_root.parent.parent,
        Path.cwd(),
    ]:
        p = base / disk_rel
        if _has_compiled_spa(p):
            return p
    return bundle_root / "ui"


def start_server(port: int, bundle_root: Path, meta: dict):
    app = Flask(__name__)
    spa_dir = _resolve_spa_dir(bundle_root)
    real_bundle = spa_dir.resolve() != (bundle_root / "ui").resolve() and _has_compiled_spa(spa_dir)
    bundle_source = ("bundled-spa" if spa_dir.resolve() == (bundle_root / "real_app").resolve() else "development-spa") if real_bundle else "recovery-shell"
    assets_dir = bundle_root / "assets"

    @app.route("/api/health")
    def health():
        return jsonify({
            "ok": True,
            "app": meta["title"],
            "spa_dir": str(spa_dir),
            "real_bundle": real_bundle,
            "bundle_source": bundle_source,
            "soul_circle_aspects": "v1",
        })

    @app.route("/api/soul-circle/spec")
    def api_soul_circle_spec():
        return jsonify({
            "ok": True,
            "signs": list(ATLAS_SIGNS),
            "placementKeys": list(CONNECTION_PLACEMENT_KEYS),
            "aspects": [{"name": n, "angle": a, "allowedOrb": o} for n, a, o in SOUL_CIRCLE_ASPECT_TABLE],
        })

    @app.route("/api/soul-circle/aspects", methods=["POST"])
    def api_soul_circle_aspects():
        body = request.get_json(force=True, silent=True) or {}
        return jsonify(compare_verified_soul_circle_aspects(body.get("chartA"), body.get("chartB")))

    @app.route("/api/platform")
    def plat():
        return jsonify(platform_exclusive.get_system_overview())

    @app.route("/api/usb")
    def api_usb():
        return jsonify(platform_exclusive.scan_usb_hardware())

    @app.route("/api/disks")
    def api_disks():
        return jsonify(platform_exclusive.scan_physical_disks())

    @app.route("/api/clipboard")
    def api_clip():
        return jsonify({"text": platform_exclusive.get_clipboard_text()})

    @app.route("/api/location/resolve", methods=["POST"])
    def api_location_resolve():
        body = request.get_json(force=True, silent=True) or {}
        place = str(body.get("place") or "").strip()
        if not place:
            return jsonify({"ok": False, "error": "Birthplace query is required."}), 400
        match = resolve_offline_place(place)
        if not match:
            return jsonify({
                "ok": False,
                "error": f"'{place}' was not found in the offline city gazetteer. Enter exact latitude, longitude, and IANA timezone manually (device timezone is never silently substituted).",
            }), 404
        return jsonify({"ok": True, **match})

    @app.route("/api/<path:unknown>", methods=["GET", "POST", "PUT", "DELETE"])
    def api_not_found(unknown):
        return jsonify({"ok": False, "error": f"Endpoint /api/{unknown} is unavailable in local offline mode."}), 404

    @app.route("/_nw_assets/<path:f>")
    def nw_assets(f):
        return send_from_directory(assets_dir, f)

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_spa(path):
        if path:
            target = spa_dir / path
            if target.exists() and target.is_file():
                return send_from_directory(spa_dir, path)
        return send_from_directory(spa_dir, "index.html")

    app.run(host="127.0.0.1", port=port, debug=False, use_reloader=False)
