#!/usr/bin/env python3
"""Reversible, local-only update of the seven installed Niulai pets."""

from __future__ import annotations

import argparse
import ctypes
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import sys
import tempfile
import tomllib

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / ".pet-runs" / "direct"
IDS = ("bw-blank", "bw-cool", "highland", "dozy", "groove", "interactive", "fangkong")
PARTS = {"pet.json", "README.md", "LICENSE", "SOURCE_ATTRIBUTION.md", "spritesheet.webp"}
COUNTS = [4] * 9 + [8, 8] + [4] * 6
DANCES = 33


def need(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def pid(key):
    need(key in IDS, "未注册的角色")
    return f"niulai-{key}-encore-v2"


def tree(folder):
    need(not folder.is_symlink() and folder.is_dir(), f"目录异常 {folder}")
    names = {f.name for f in folder.iterdir()}
    need(names == PARTS | {"SHA256SUMS"}, f"含额外文件或文件缺失，已保留原样 {folder}")
    for p in folder.iterdir():
        need(not p.is_symlink() and p.is_file(), f"文件类型异常 {p}")
    return {k: (folder / k).read_bytes() for k in names}


def checks(data):
    return ("".join(f"{sha(data[name])}  {name}\n" for name in sorted(PARTS))).encode()


def baseline(key):
    # Local v2 source, pinned by the reviewed SHA256SUMS manifest.
    path = ROOT / "pets" / pid(key)
    orig = {name: (path / name).read_bytes() for name in PARTS | {"SHA256SUMS"}}
    need(checks(orig) == orig["SHA256SUMS"], f"基础版摘要异常 {key}")
    return orig


def upgradeable(key, data):
    # The v2, 32-dance and earlier 33-dance releases share a folder name. Pin their
    # complete manifests, not just pet.json or the original artwork.
    previous = json.loads((ROOT / "pet-projects/native-upgrades.json").read_bytes())
    return data == baseline(key) or (
        checks(data) == data["SHA256SUMS"] and sha(data["SHA256SUMS"]) in previous[key]
    )


def make(key, verified):
    package = baseline(key)
    meta = json.loads(package["pet.json"])
    report = json.loads((verified / key / "report.json").read_bytes())
    blob = (verified / key / "spritesheet.webp").read_bytes()
    need(report["id"] == key and report["version"] == 3, "图集或角色错误")
    need(report["sourceHash"] == sha(package["spritesheet.webp"]), "原角色不匹配")
    need(report["sha256"] == sha(blob) and len(blob) == report["bytes"], "新图集摘要异常")
    need(not report["edges"] and not report["components"], "请先检查动作轮廓")
    moves = {m["id"]: m for m in report["tracks"]}
    need(len(report["tracks"]) == len(moves) == DANCES and
         moves.get("shoulder", {}).get("bars") == 4 and
         moves.get("love-options", {}).get("bars") == 20 and
         moves["love-options"]["distinct"] >= 380 and
         [m["id"] for m in report["tracks"][12:15]] == ["shoulder", "love-options", "seaweed"] and
         all(m["distinct"] >= 6 for m in report["tracks"]), "动作不完整")
    need(blob[:4] == b"RIFF" and blob[8:16] == b"WEBPVP8X" and blob[20] & 2 and
         int.from_bytes(blob[24:27], "little") == 1535 and
         int.from_bytes(blob[27:30], "little") == 3535, "缺少动画或画格尺寸错误")
    need(report["durationMs"] == report["tracks"][-1]["end"] and
         report["frames"] == report["tracks"][-1]["endFrame"], "时间轴不完整")
    title = meta["displayName"].removesuffix(" · 科目三") + f" · {DANCES}支舞"
    meta.update(
        displayName=title, name=title,
        description=f"待机轮跳 {DANCES} 支舞，推山舞从运球开始，Love Options 全长 80 拍。工作摇花手，复核科目三，悬停扑屏。支持八方向拖动和十六向注视。",
        spriteVersionNumber=3, rows=17, frameCounts=COUNTS,
    )
    meta["frame"]["rows"] = 17
    songs = "、".join(t["name"] for t in report["tracks"])
    md = f"""**简体中文** · [English](#english)

# {title}

## 简体中文

保留原宠物的本地 ID。此目录使用 1536 × 3536 的 17 行 v3 图集，适用于支持 v3 和动态 WebP 背景的桌面客户端。
待机从抖耳朵开始，接着轮跳 {DANCES} 支舞。整轮 {report["durationMs"] / 1000:.1f} 秒，静音循环。

约 34 秒进入推山舞（铁山靠），交叉运球、起跳投篮，再转身顶肩。约 43 秒开始按 BESTie《Love Options》副歌改编的 80 拍舞段。小牛平伸右臂，左手探到右侧，分三拍往左收，再换边。每次轻点都配合小幅扭头、提胯和脚尖落地。花瓣跟着换边，小爱心从两边飘落。眨眼后，睁眼的一瞬间，眼角会闪出两颗小星星。

工作时摇花手，复核时跳科目三。鼠标移入会扑屏。任务状态、拖动和注视会暂时接管待机格。

### 拖动

水平拖动是原来的左右滑步。向上是海草舞，向下是电摇嘲讽。左上是打车摇，右上是骑马舞，左下是激光雨，右下是推山舞的顶肩动作。

### 待机舞序

{songs}

### 使用范围

{DANCES} 支舞都在图集里。超出原生画格的光效由同机的「牛来特效」透明层绘制。无需打开舞厅。
只在本机使用。仅供个人非商业用途，请保留原始署名和许可。

## English

[简体中文](#简体中文) · **English**

This edition keeps the original pet ID. Use a desktop client that supports 17-row v3 sheets and animated WebP backgrounds. Each 1536 × 3536 sheet includes all {DANCES} routines. The silent loop starts with an ear twitch and lasts {report["durationMs"] / 1000:.1f} seconds.

At 0:34 the calf dribbles, crosses over and takes a jump shot before turning into the shoulder bump. At 0:43 the 80-count adaptation of BESTie’s *Love Options* begins. With the right arm held out, the left paw reaches across and taps its way back in three beats. A small head turn and hip lift accompany each toe tap. Petals follow as the calf switches sides, and little hearts drift down past its ears. After each blink, two little stars appear just as the eye opens.

During a task the calf rolls its wrists. During review it dances Kemusan. Hover to make it leap. Tasks, dragging and gaze can interrupt the loop.

### Drag directions

Drag horizontally for a side step, up for Seaweed or down for Electric Shuffle. The diagonals are Hail a Taxi (upper left), Horse Dance (upper right), Laser Rain (lower left) and Shoulder Bump (lower right). The [dance list](#待机舞序) uses the names shown in the player.

### Usage

The pet includes the basketball, petals and hearts. The optional Mac helper adds effects outside the frame. The dance hall can stay closed. For local, personal, non-commercial use only. Keep the original credits and license.
"""
    package["pet.json"] = (json.dumps(meta, ensure_ascii=False, indent=2) + "\n").encode()
    package["README.md"] = md.encode()
    package["spritesheet.webp"] = blob
    package["SHA256SUMS"] = checks(package)
    return package


def selection(home):
    config = home / "config.toml"
    need(config.is_file() and not config.is_symlink(), "客户端配置不适合原位更新")
    return tomllib.loads(config.read_text()).get("desktop", {}).get("selected-avatar-id")


def resolve(home, current):
    for key in IDS:
        if current == "custom:" + pid(key):
            return key
    if not isinstance(current, str) or not current.startswith("pet_"):
        return None
    path = home / ".codex-global-state.sqlite"
    if not path.is_file():
        return None
    # Read only the mapping for local pet IDs, never edit client state storage.
    con = sqlite3.connect(f"{path.as_uri()}?mode=ro", uri=True, timeout=1)
    try:
        for (raw,) in con.execute("SELECT value FROM settings WHERE key='migrated-cloud-pet-ids-v1'"):
            for index in json.loads(raw).values():
                if not isinstance(index, dict):
                    continue
                for key in IDS:
                    if index.get("custom:" + pid(key)) == current:
                        return key
    finally:
        con.close()
    return None


def update_selection(home, before, after):
    if not before or not after or before == after:
        return False
    cfg = home / "config.toml"
    raw = cfg.read_bytes()
    d = tomllib.loads(raw.decode())
    if d.get("desktop", {}).get("selected-avatar-id") != before:
        return False  # never override a new user choice
    pattern = r'''(?m)^(\s*selected-avatar-id\s*=\s*["'])''' + re.escape(before) + r'''(["']\s*(?:#[^\n]*)?)$'''
    updated, n = re.subn(pattern, lambda m: m[1]+after+m[2], raw.decode())
    d["desktop"]["selected-avatar-id"] = after
    need(n == 1 and d == tomllib.loads(updated), "未能只替换桌宠选择")
    with tempfile.NamedTemporaryFile(dir=home, prefix=".niulai-pref-", delete=False) as f:
        f.write(updated.encode())
        f.flush()
        os.fsync(f.fileno())
        tmp = Path(f.name)
    try:
        shutil.copymode(cfg, tmp)
        if cfg.read_bytes() != raw:
            return False
        tmp.replace(cfg)
    finally:
        tmp.unlink(missing_ok=True)
    need(selection(home) == after, "宠物选择未写入")
    return True


def swap(a, b):
    # Both paths are on one volume. macOS can exchange two nonempty folders
    # atomically so the client cannot see a v2 manifest with a v3 image.
    if sys.platform == "darwin":
        exchange = ctypes.CDLL(None, use_errno=True).renamex_np
        exchange.argtypes = [ctypes.c_char_p, ctypes.c_char_p, ctypes.c_uint]
        exchange.restype = ctypes.c_int
        if exchange(os.fsencode(a), os.fsencode(b), 0x00000002):
            raise OSError(ctypes.get_errno(), "宠物目录原位交换失败")
    else:
        tmp = b.with_name(b.name + ".old")
        a.rename(tmp)
        try:
            b.rename(a)
        except BaseException:
            tmp.rename(a)
            raise
        tmp.rename(b)


def digest_tree(data):
    return {name: sha(buf) for name, buf in sorted(data.items())}


def activate(home, verified, operation, use_current, restore):
    dest = home / "pets"
    backups = home / "pet-backups"
    need(home.is_absolute() and dest.is_dir() and not dest.is_symlink() and not backups.is_symlink(), "本机目录异常")
    before = selection(home)
    current = resolve(home, before) if use_current else None
    after = "custom:" + pid(current) if current else before
    old = {}
    new = {}
    if operation == "restore":
        restore = restore.resolve()
        need(restore.parent == backups.resolve() and restore.name.startswith("niulai-direct-"), "备份位置错误")
        receipt = json.loads((restore / "receipt.json").read_bytes())
        if before == receipt["after"]:
            after = receipt["before"]
    for key in IDS:
        path = dest / pid(key)
        data = tree(path)
        need(checks(data) == data["SHA256SUMS"], f"文件有本机改动，保留原样 {key}")
        old[key] = digest_tree(data)
        if operation == "restore":
            files = tree(restore / pid(key))
            need(old[key] == receipt["new"][key] and digest_tree(files) == receipt["old"][key],
                 f"自备份后有其他修改 {key}")
        else:
            files = make(key, verified)
            need(data == files or (operation != "check" and upgradeable(key, data)),
                 f"当前目录不属于本次升级范围 {key}")
        new[key] = files
    changed = [key for key in IDS if old[key] != digest_tree(new[key])]
    print("已核对", len(new), "只，应更新", len(changed), "只。当前本地对应角色", current or "不切换")
    if operation in {"check", "dry"} or (not changed and before == after):
        return
    backups.mkdir(mode=0o700, exist_ok=True)
    name = datetime.datetime.now().strftime("niulai-direct-%Y%m%d-%H%M%S-")
    archive = Path(tempfile.mkdtemp(dir=backups, prefix=name))
    for key in IDS:
        shutil.copytree(dest / pid(key), archive / pid(key), symlinks=True)
        need(digest_tree(tree(archive / pid(key))) == old[key], "更新前备份校验失败")
    record = dict(before=before, after=after, old=old, new={k: digest_tree(v) for k, v in new.items()})
    (archive / "receipt.json").write_text(json.dumps(record, indent=2) + "\n")
    print("备份", archive, flush=True)
    with tempfile.TemporaryDirectory(prefix=".niulai-local-", dir=home) as td:
        stage = Path(td)
        done = []
        try:
            for key in changed:
                folder = stage / pid(key)
                folder.mkdir()
                for name, content in new[key].items():
                    (folder / name).write_bytes(content)
                need(tree(folder) == new[key], "暂存核验失败")
            for key in changed:
                path = dest / pid(key)
                need(digest_tree(tree(path)) == old[key], f"准备期间文件有改动 {key}")
                swap(path, stage / pid(key))
                done.append(key)
            for key in IDS:
                need(tree(dest / pid(key)) == new[key], f"落盘校验失败 {key}")
            if update_selection(home, before, after):
                print("已在桌面偏好中选择对应的本机宠物")
        except BaseException:
            for key in reversed(done):
                swap(dest / pid(key), stage / pid(key))
            raise
    print("已写入并核对", len(done), "只。")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--home", type=Path, default=Path(os.environ.get("CODEX_HOME", Path.home() / ".codex")))
    ap.add_argument("--verified", type=Path, default=BUILD / "verified")
    group = ap.add_mutually_exclusive_group()
    group.add_argument("--install", action="store_true")
    group.add_argument("--check", action="store_true")
    group.add_argument("--restore", type=Path)
    ap.add_argument("--use-current", action="store_true")
    args = ap.parse_args()
    op = "restore" if args.restore else "install" if args.install else "check" if args.check else "dry"
    activate(args.home.expanduser(), args.verified, op, args.use_current, args.restore)
