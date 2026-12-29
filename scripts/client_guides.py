"""Make matching installation instructions for GitHub and the offline picker."""

from __future__ import annotations

import json
from pathlib import Path

RAW = "https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/"
FORMATS = {
    "zip": ("zip", "ZIP · 11 行"),
    "atlas": ("atlas", "WebP · 11 行"),
    "v1-atlas": ("atlas", "WebP · 9 行"),
    "v1-zip": ("zip", "ZIP · 9 行"),
}


def duplicate_check(item: dict, client_id: str) -> str:
    """Use one character key across editions, grid sizes and legacy folders."""
    role = item["sourceId"].removesuffix("-v2")
    if client_id in {"codex", "cli", "desktop", "agents"}:
        scope = "目标宠物列表及 CODEX_HOME 下的 pets 和 avatars 两个目录"
    elif client_id == "work":
        scope = "私人库的全部分页，包含名称带「终端」的条目"
    else:
        scope = "目标客户端的宠物列表"
    return (
        f"先按「牛来·{item['name']}」或 {role}- 前缀查重，检查{scope}。"
        "同一角色已有任一版本时，说明版本和兼容性，跳过新增。"
    )


def client_guides(root: Path, catalog: list[dict]) -> tuple[str, dict[Path, bytes]]:
    clients = json.loads((root / "gallery/clients.json").read_bytes())
    if not clients or len({c["id"] for c in clients}) != len(clients):
        raise ValueError("客户端 ID 缺失或重复")
    for c in clients:
        if not c["docs"].startswith("https://") or c["format"] not in FORMATS:
            raise ValueError(f"客户端缺少文档或格式 {c['name']}")
        c["file"], c["label"] = FORMATS[c["format"]]
        c["legacy"] = c["format"].startswith("v1-")
        c["prompts"] = {}
    output = {}
    for item in catalog:
        for edition in [item] + ([item["dance"]] if "dance" in item else []):
            title = edition["title"]
            rows, blocks = [], []
            for client in clients:
                target = edition["compat"] if client["legacy"] else edition
                file = client["file"]
                artifact = target[file]
                url = RAW + artifact
                sha = target[file + "Sha256"]
                label = client["name"]
                kind = client["label"]
                detail = client["guide"]
                instructions = (
                    "先确认已具备对应的 Pet 功能和使用授权。优先用所附原包，缺少时可用下方地址。"
                    "核对 SHA-256 和目录名，检查包内校验清单。保留 LICENSE 和 SOURCE_ATTRIBUTION.md。"
                    "同名已存在时跳过。不要覆盖、删除、切换宠物、安装其他软件或运行包内脚本。"
                    "无法操作本机时给我手动步骤。"
                    if file == "zip"
                    else "只使用原文件，不重画或转码。若缺少附件或校验失败，请暂停并说明。请遵守该版本的使用许可。"
                )
                prompt = (
                    f"目标为 {label}，小牛是「{title}」。\n"
                    f"{duplicate_check(item, client['id'])}\n{client['action']}\n"
                    f"{instructions}\n"
                    f"{'目录' if file == 'zip' else '文件'}  {target['id']}{'' if file == 'zip' else '.webp'}\n"
                    f"原件  {url}\nSHA-256  {sha}"
                )
                client["prompts"][edition["id"]] = prompt
                download = f"../../{artifact}?raw=true"
                rows.append(
                    f"| [{label}](#{client['id']}) | {client['type']} · {client['host']} | [{kind}]({download}) |"
                )
                blocks.append(f"""<a id="{client["id"]}"></a>
### {label}

{detail}

[下载 {kind}]({download}) · [查看说明]({client["docs"]})

```text
{prompt}
```""")
            doc = f"""# {title}

[返回牧场](../../README.md) · [离线图鉴](../../downloads/niulai-gallery.zip?raw=true) · [校验清单](../../downloads/SHA256SUMS)

选择客户端名称，点代码块右上角的复制按钮。ZIP 用于本地安装，WebP 请保存原文件。社区条目需要提前配置对应工具。仅在获得授权的范围内使用，保留本版的 [LICENSE](../../pets/{edition["id"]}/LICENSE) 和[素材说明](../../pets/{edition["id"]}/SOURCE_ATTRIBUTION.md)。

| 客户端 | 使用条件 | 下载 |
| --- | --- | --- |
{chr(10).join(rows)}

**同一只牛先选一个版本。** 日常版和舞蹈版共用造型。9 行版保留 57 帧动作，11 行版另有中立姿势和十六向注视。安装前查看宠物列表，已有同款就复用。把兼容包放进 avatars 也可能让它出现在同一列表。

{chr(10).join([b + chr(10) for b in blocks])}"""
            output[root / "docs/install" / (edition["id"] + ".md")] = doc.encode()
    for c in clients:
        del c["action"]
    data = json.dumps(clients, ensure_ascii=False, indent=2).replace("<", "\\u003c")
    script = "// 由 scripts/build_gallery.py 根据 gallery/clients.json 生成。\n"
    return script + "const petClients = " + data + ";\n", output
