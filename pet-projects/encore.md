# 科目三版的六帧编舞

以舞蹈版每只小牛的造型为准，新增六个复核姿势。从交叉手的低位开始，向左扫手，右膝内扣、脚尖向外翻。回到中间换手，向右重复。有些小牛用提脚来表现翻脚腕。六帧快速轮播，最后一拍多停片刻。

| 桌宠包 | 逐只动图 | 复核说明 |
| --- | --- | --- |
| [放空版](../pets/niulai-fangkong-encore-v2/) | [播放六帧](../previews/encore/fangkong.gif) | 交叉手和两侧扫腿分开可辨。部分翻脚用抬脚代替。左上和偏左下的俯仰较轻。 |
| [问号脸](../pets/niulai-bw-blank-encore-v2/) | [播放六帧](../previews/encore/bw-blank.gif) | 侧扫和提腿完整，问号斑在头部。左上近正面的一格偏转较轻。 |
| [爱心鼻](../pets/niulai-bw-cool-encore-v2/) | [播放六帧](../previews/encore/bw-cool.gif) | 提脚、交叉、侧扫完整，心形鼻斑保留。左向的两个斜视角度较近。 |
| [高地卷](../pets/niulai-highland-encore-v2/) | [播放六帧](../previews/encore/highland.gif) | 扫手、扫腿明确，保留长角和卷毛。向上和向下的近中线相邻角度较轻。 |
| [困困包](../pets/niulai-dozy-encore-v2/) | [播放六帧](../previews/encore/dozy.gif) | 动作与垂耳稳定。横向附近两个向下的分量较轻，未见显著底色残留。 |
| [扭扭舞](../pets/niulai-groove-encore-v2/) | [播放六帧](../previews/encore/groove.gif) | 双向扫手和提脚可辨，上翘额毛保留，横向附近的三格俯仰较轻。 |
| [经典侧眼](../pets/niulai-interactive-encore-v2/) | [播放六帧](../previews/encore/interactive.gif) | 科目三的双向扫手与提脚清楚。两格左下方向差异较小，左上接近正面。 |

每只宠物都沿用原图集的其他 82 格，包括原来的 16 向注视与中立姿势。保留的方向已用三份独立盲测记录复核。七张新联络表分别做了最终视觉检查。原画与立体舞的节拍和动作幅度有差异。

## 生成与重建

七次使用内置 image_gen，每个角色独立制作一条六帧图。在下面的生成词中，将 `{identity}` 替换为[角色表](dance.json)中对应的 `identity` 文本，使用各角色舞蹈版的 `assets/preview.png` 和六格间距模板作为参考。这些制作资料不会进入桌宠 ZIP。

```text
Create one very wide horizontal animation strip, exactly SIX distinct full-body poses of this user's own plush toy calf doing a playful Chinese "科目三" ankle-swivel dance. Use the first reference for exact identity, keep face, attitude, markings, fur, ears, horns, anatomy, colors and feet. {identity} The other image is a SPACING guide only, never render its marks.
Front-facing calf joyfully checking from side to side, a low loose stance, weight switches LEFT and RIGHT. Make the alternating inward knees and outward rolling tips of the FEET VERY CLEAR. Hands sweep from one side to the other via crossed wrists. Slightly bend the elbows. Two attached arms, two hands, two legs, two feet. Six consecutive animated poses from LEFT TO RIGHT:
1. Feet spread, toes angled apart, soft knees, wrists form an X at chest, look forward.
2. Bend low towards screen LEFT, weight on left foot, RIGHT knee folded inward and right toe rolled on its edge, both hands point out to left.
3. Lean further left, right heel flicks outward to the right very visibly on toe tip, hands split to high and low on left side, checking to left.
4. Back to center low, feet together knees in, elbows out, cross wrists again the other way. A quick blink.
5. Reverse to screen RIGHT, weight on right foot, LEFT knee turned in, left heel rolls outward and hands go right.
6. Lean right, left heel flicked out and toe down on far left, hands split high and low, glancing right, ready to return.
Plush tactile dimensional studio quality, convincing joints. One straight row, one complete calf centered per equal-width slot, with generous SOLID BLUE gaps and margins between toys and around edges. Matching head size and baseline, each body at about 60 percent of image height, inside 80 percent of slot width. Background must be flat pure #0000FF everywhere. No ground or shadows, no blur, props, trails, letters, numbers, guide marks, grid, gradients, diagram, costumes, or added symbols. No cropping. Only six complete toys on blue.
```

[验收清单](encore.json)记录源图、[透明动作行](encore/)及解码后完整图集的 SHA-256。运行 `python3 scripts/build_encore.py` 可从保留的动作行重新拼合。在末尾加 `--check` 可只做核对。
