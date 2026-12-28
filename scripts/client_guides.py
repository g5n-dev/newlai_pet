"""Build paired GitHub guides and the offline picker's Chinese prompts."""

from __future__ import annotations

import json
from pathlib import Path

RAW = "https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/"
FORMATS = {
    "zip": ("zip", "ZIP · 11 行", "11-row ZIP"),
    "atlas": ("atlas", "WebP · 11 行", "11-row WebP"),
    "v1-atlas": ("atlas", "WebP · 9 行", "9-row WebP"),
    "v1-zip": ("zip", "ZIP · 9 行", "9-row ZIP"),
}


def duplicate_check(item: dict, client_id: str, *, english: bool) -> str:
    """Use the real display name and one ID prefix across editions and locales."""
    role = item["sourceId"].removesuffix("-v2")
    if client_id in {"codex", "cli", "desktop", "agents"}:
        scope = "目标宠物列表及 CODEX_HOME 下的 pets 和 avatars 两个目录"
        where = "the pet list and both pets and avatars under CODEX_HOME"
    elif client_id == "work":
        scope = "私人库的全部分页，包含名称带「终端」的条目"
        where = "every page of my private library, including entries marked 终端"
    else:
        scope = "目标客户端的宠物列表"
        where = "the client's pet list"
    if english:
        return (
            f"Check {where} for 牛来·{item['name']} or the ID prefix “{role}-”. "
            "If any edition exists, explain its compatibility and skip adding another."
        )
    return (
        f"先按「牛来·{item['name']}」或 {role}- 前缀查重，检查{scope}。"
        "同一角色已有任一版本时，说明版本和兼容性，跳过新增。"
    )


def prompt_for(item, edition, client, text, target, *, english):
    file = client["file"]
    is_zip = file == "zip"
    check = duplicate_check(item, client["id"], english=english)
    if english:
        intro = f"Help me use {edition['title']} in {text['name']}."
        source = "Source"
        label = "Folder" if is_zip else "File"
        instructions = (
            "Confirm support and use the attached ZIP or the source below. "
            "Verify the SHA-256, folder name and internal checksums. Keep all package files. "
            "Do not overwrite, delete or switch pets, install other software or run bundled scripts. "
            "Give manual steps if you cannot access my computer."
            if is_zip
            else "Use the original attachment without redrawing or converting it. "
            "Stop if it is missing or its SHA-256 does not match."
        )
    else:
        intro = f"请帮我在 {text['name']} 中使用「{edition['title']}」。"
        source = "原件"
        label = "目录" if is_zip else "文件"
        instructions = (
            "确认客户端支持后，优先用所附 ZIP，缺少时再从下方地址下载。"
            "核对 SHA-256、目录名和包内校验清单，保留全部文件。"
            "不要覆盖、删除或切换宠物，不要安装其他软件或运行包内脚本。"
            "无法操作本机时，请给我手动步骤。"
            if is_zip
            else "请使用附件原件，不要重画或转码。附件缺失或 SHA-256 不符时，请停下并说明原因。"
        )
    return (
        f"{intro}\n{check}\n{text['action']}\n{instructions}\n"
        f"{label}  {target['id']}{'' if is_zip else '.webp'}\n"
        f"{source}  {RAW}{target[file]}\nSHA-256  {target[file + 'Sha256']}"
    )


def guide(item, edition, clients, translation=None):
    english = translation is not None
    name = edition["id"]
    if english:
        character = translation["characters"][item["sourceId"]]
        variant = "Daily" if name == item["id"] else "Dance"
        header = f"""[简体中文]({name}.md) · **English**　|　[NewLai Ranch](../../README.en.md)

# {character} · {variant}

Look for **{edition["title"]}** in the pet list. If you already have this calf, check which edition you have before installing another.

Click a client name for instructions and a prompt you can copy. Keep the extracted folder intact or save the original WebP. Community tools require separate setup.

| Client | Setup | Download |
| --- | --- | --- |"""
        download_label, docs_label = "Download", "Documentation"
        footer = f"""[Offline gallery](../../downloads/niulai-gallery.zip?raw=true) · [Checksums](../../downloads/SHA256SUMS) · [Package terms](../../pets/{name}/LICENSE) · [Asset details](../../pets/{name}/SOURCE_ATTRIBUTION.md)"""
    else:
        header = f"""**简体中文** · [English]({name}.en.md)　|　[返回牧场](../../README.md)

# {edition["title"]}

先在宠物列表里找这只小牛。已有同款时，确认版本是否合适，避免重复安装。

点客户端名称查看步骤，在代码块右上角复制提示词。解压 ZIP 时保留整个文件夹，下载 WebP 时保存原文件。社区工具需要提前配置。

| 客户端 | 使用条件 | 下载 |
| --- | --- | --- |"""
        download_label, docs_label = "下载", "查看文档"
        footer = f"""[离线图鉴](../../downloads/niulai-gallery.zip?raw=true) · [校验清单](../../downloads/SHA256SUMS) · [随包许可](../../pets/{name}/LICENSE) · [素材说明](../../pets/{name}/SOURCE_ATTRIBUTION.md)"""

    rows, blocks = [], []
    for client in clients:
        key = client["id"]
        target = edition["compat"] if client["legacy"] else edition
        download = f"../../{target[client['file']]}?raw=true"
        if english:
            text = translation["clients"][key]
            kind = FORMATS[client["format"]][2]
            host = text["host"]
        else:
            text = client
            kind = client["label"]
            host = f"{client['type']} · {client['host']}"
        prompt = prompt_for(item, edition, client, text, target, english=english)
        if not english:
            client["prompts"][name] = prompt
        rows.append(f"| [{text['name']}](#{key}) | {host} | [{kind}]({download}) |")
        # GitHub also creates a heading ID. Keep it distinct from the stable link above it.
        heading = text["name"]
        if heading.lower() == key:
            heading += " " + text["host"]
        blocks.append(f"""<a id="{key}"></a>

## {heading}

{text["guide"]}

[{download_label} {kind}]({download}) · [{docs_label}]({client["docs"]})

```text
{prompt}
```""")
    sections = [header + "\n" + "\n".join(rows), *blocks, "---", footer]
    return ("\n\n".join(sections) + "\n").encode()


def client_guides(root: Path, catalog: list[dict]) -> tuple[str, dict[Path, bytes]]:
    clients = json.loads((root / "gallery/clients.json").read_bytes())
    translation = json.loads((root / "gallery/clients.en.json").read_bytes())
    ids = {c["id"] for c in clients}
    if not clients or len(ids) != len(clients):
        raise ValueError("客户端 ID 缺失或重复")
    if ids != set(translation["clients"]):
        raise ValueError("中英文客户端列表不一致")
    for c in clients:
        if not c["docs"].startswith("https://") or c["format"] not in FORMATS:
            raise ValueError(f"客户端缺少文档或格式 {c['name']}")
        c["file"], c["label"], _ = FORMATS[c["format"]]
        c["legacy"] = c["format"].startswith("v1-")
        c["prompts"] = {}
    output = {}
    for item in catalog:
        for edition in [item] + ([item["dance"]] if "dance" in item else []):
            page = root / "docs/install" / edition["id"]
            output[page.with_suffix(".md")] = guide(item, edition, clients)
            output[page.with_suffix(".en.md")] = guide(item, edition, clients, translation)
    for c in clients:
        del c["action"]
    data = json.dumps(clients, ensure_ascii=False, indent=2).replace("<", "\\u003c")
    script = "// 由 scripts/build_gallery.py 根据 gallery/clients.json 生成。\n"
    return script + "const petClients = " + data + ";\n", output
