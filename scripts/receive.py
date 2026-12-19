"""Verify the temporary delivery before staging any files for Pages."""
from hashlib import sha256
import os
from pathlib import Path
import re
import stat
import sys
import tempfile
import urllib.parse
import urllib.request
import zipfile

MAX_ZIP = 965_000_000
MAX_DATA = 940_000_000
MAX_ITEM = 32 * 1024 * 1024
ENTRY = re.compile(r"index\.json|j/[a-f0-9]{32}\.json|m/[a-f0-9]{32}\.(?:webp|woff2)")


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


def validate(file, out, checksum, generation):
    """Only regular JSON, WebP and WOFF2 objects with matching content keys."""
    require(re.fullmatch("[a-f0-9]{64}", checksum) and re.fullmatch("[a-f0-9]{64}", generation), "无效摘要")
    require(file.is_file() and 0 < file.stat().st_size <= MAX_ZIP, "传输包体积异常")
    require(not out.exists() and not out.is_symlink(), "需要全新目录")
    digest = sha256()
    with file.open("rb") as stream:
        for buf in iter(lambda: stream.read(1 << 20), b""):
            digest.update(buf)
    require(digest.hexdigest() == checksum, "传输包校验失败")
    with zipfile.ZipFile(file) as archive, tempfile.TemporaryDirectory(dir=out.parent) as work:
        base = Path(work) / "staging"
        (base / "m").mkdir(parents=True)
        (base / "j").mkdir()
        items = archive.infolist()
        require(0 < len(items) <= 150000, "文件数量异常")
        require(sum(f.file_size for f in items) <= MAX_DATA, "展开后的数据过大")
        names = set()
        for obj in items:
            name = obj.filename
            require(name == obj.orig_filename and ENTRY.fullmatch(name) and name not in names, "重复或未知的对象")
            mode = obj.external_attr >> 16
            require(stat.S_IFMT(mode) in (0, stat.S_IFREG) and not obj.is_dir(), "拒绝非常规文件")
            require(0 < obj.file_size <= MAX_ITEM and not (obj.flag_bits & 1), "单个对象无效")
            require(obj.compress_type in (zipfile.ZIP_DEFLATED, zipfile.ZIP_STORED), "压缩格式不支持")
            raw = archive.read(obj)
            key = generation if name == "index.json" else name[2:34]
            require(len(raw) == obj.file_size and sha256(raw).hexdigest().startswith(key), "对象校验失败")
            with (base / name).open("xb") as handle:
                handle.write(raw)
            names.add(name)
        require("index.json" in names, "缺少清单")
        base.rename(out)


class HTTPSRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        require(urllib.parse.urlsplit(newurl).scheme == "https", "下载跳转应使用 HTTPS")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def receive(out):
    env = os.environ
    require(env["GITHUB_REF"] == "refs/heads/main" and env["GITHUB_EVENT_NAME"] == "workflow_dispatch", "仅允许 main 受控发布")
    repo, asset = env["GITHUB_REPOSITORY"], env["ARCHIVE_ASSET"]
    require(re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo), "仓库名称不符")
    require(re.fullmatch(r"[1-9][0-9]{0,18}", asset), "临时文件编号无效")
    require(re.fullmatch("[a-f0-9]{32}", env["ARCHIVE_JOB"]), "任务编号无效")
    path = f"https://api.github.com/repos/{repo}/releases/assets/{asset}"
    req = urllib.request.Request(path, headers={"Accept": "application/octet-stream", "User-Agent": "DaveBot-Archives"})
    # Release downloads may redirect to temporary signed URLs. Never forward credentials.
    req.add_unredirected_header("Authorization", "Bearer " + env["GH_TOKEN"])
    with tempfile.TemporaryDirectory(dir=out.parent) as folder:
        target = Path(folder) / "transfer.zip"
        with urllib.request.build_opener(HTTPSRedirect()).open(req, timeout=180) as response, target.open("wb") as handle:
            total = 0
            for buf in iter(lambda: response.read(1 << 20), b""):
                total += len(buf)
                require(total <= MAX_ZIP, "传输包过大")
                handle.write(buf)
        validate(target, out, env["ARCHIVE_DIGEST"], env["ARCHIVE_GENERATION"])


if __name__ == "__main__":
    require(len(sys.argv) == 2, "需指定独立工作目录")
    try:
        receive(Path(sys.argv[1]))
    except Exception as exc:
        # Do not send temporary signed addresses or file content into public logs.
        raise SystemExit(f"档案接收失败 ({type(exc).__name__})") from None
