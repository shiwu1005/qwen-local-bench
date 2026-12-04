# -*- coding: utf-8 -*-
"""生成抖音图片卡片：Qwen4-35B-A3B 在 AI Max 395 上实测（含 Qwen3.8/Qwen3.6 对照）"""
import os
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920
OUT = r"D:\ashdsh\reports\cards"
os.makedirs(OUT, exist_ok=True)
FONT_B = r"C:\Windows\Fonts\msyhbd.ttc"
FONT_R = r"C:\Windows\Fonts\msyh.ttc"

BG_TOP, BG_BOT = (13, 17, 26), (8, 10, 16)
CYAN, ORANGE, GREEN, RED = (34, 211, 238), (251, 146, 60), (74, 222, 128), (248, 113, 113)
WHITE, GREY = (240, 244, 248), (148, 163, 184)
CARD, CARD_BORDER = (23, 29, 42), (38, 48, 66)
FOOT = "本机实测 · 数据可复现"


def font(size, bold=True):
    return ImageFont.truetype(FONT_B if bold else FONT_R, size)


def bg():
    img = Image.new("RGB", (W, H), BG_BOT)
    d = ImageDraw.Draw(img)
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=tuple(int(BG_TOP[i] + (BG_BOT[i] - BG_TOP[i]) * t) for i in range(3)))
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-260, -420, 700, 340], fill=(34, 211, 238, 26))
    gd.ellipse([W - 420, H - 620, W + 260, H + 120], fill=(251, 146, 60, 18))
    return Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")


def header(d, kicker):
    d.text((80, 96), kicker, font=font(32, False), fill=GREY)
    d.line([(80, 152), (300, 152)], fill=CYAN, width=4)


def footer(d):
    d.line([(80, H - 150), (W - 80, H - 150)], fill=(40, 50, 66), width=2)
    d.text((80, H - 118), FOOT, font=font(28, False), fill=GREY)


def rounded(d, box, r=28):
    d.rounded_rectangle(box, radius=r, fill=CARD, outline=CARD_BORDER, width=2)


def card_cover():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "AI Max 395 实测 · 2026-12-04")
    d.text((80, 280), "Qwen4-35B-A3B", font=font(96), fill=WHITE)
    d.text((80, 420), "在 AI Max 395 上实测", font=font(76), fill=CYAN)
    d.text((80, 580), "128G 统一内存 + 核显", font=font(56, False), fill=GREY)
    d.text((80, 660), "到底能跑多快？", font=font(80), fill=ORANGE)
    rounded(d, [80, 860, W - 80, 1300])
    d.text((130, 910), "测试平台", font=font(40, False), fill=GREY)
    lines = [
        "CPU / GPU  Ryzen AI Max+ 395 / Radeon 8060S",
        "内存       128GB LPDDR5X-8533（UMA 统一内存）",
        "系统       Windows 11 · llama.cpp b12973",
        "方法       llama-bench pp512 / tg128，重复 2 次",
    ]
    y = 975
    for ln in lines:
        d.text((130, y), ln, font=font(36, False), fill=WHITE)
        y += 62
    d.text((80, 1390), "对照组：Qwen3.6 / Qwen3.8", font=font(50), fill=WHITE)
    d.text((80, 1470), "往下看数字", font=font(50), fill=WHITE)
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-01.png"))


def card_speed():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "生成速度 · 同一台机器")
    d.text((80, 210), "三个模型，三个速度", font=font(60), fill=WHITE)

    rows = [
        ("Qwen3.8-Flash-Next", "常驻引擎 · 262k 上下文", "39.4", "tok/s", WHITE),
        ("Qwen3.6-35B-A3B", "20.6 GB · 34.7B 参数", "62.0", "tok/s", CYAN),
        ("Qwen4-35B-A3B", "32.8 GB · 56.4B 参数", "46.0", "tok/s", ORANGE),
    ]
    y = 320
    for name, sub, val, unit, color in rows:
        rounded(d, [80, y, W - 80, y + 300])
        d.text((130, y + 36), name, font=font(40), fill=WHITE)
        d.text((130, y + 96), sub, font=font(26, False), fill=GREY)
        d.text((130, y + 150), val, font=font(110), fill=color)
        d.text((470, y + 210), unit, font=font(30, False), fill=GREY)
        y += 330

    d.text((80, 1350), "注：Qwen3.8 为引擎 API 实测（400 token 输出）；", font=font(26, False), fill=GREY)
    d.text((80, 1396), "另两个为 llama-bench tg128，口径不同但可比。", font=font(26, False), fill=GREY)
    d.text((80, 1470), "预填充：Qwen4 1028 / Qwen3.6 1319（pp512）", font=font(26, False), fill=GREY)
    d.text((80, 1512), "Qwen3.8 约 794（2,420 token 提示，API 口径）", font=font(26, False), fill=GREY)
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-02.png"))


def card_platform():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "同一台机器 · 三种后端")
    d.text((80, 220), "不是所有平台都能跑", font=font(64), fill=WHITE)
    rows = [
        ("Vulkan", "可用", "46.0 tok/s", GREEN, "开箱即用，推荐路径"),
        ("ROCm / HIP", "崩溃", "0xC0000005", RED, "缺 HIP SDK 10，旧库 ABI 不匹配"),
        ("CPU", "可用", "20.5 tok/s", ORANGE, "约等于 Vulkan 的 1/2.2"),
    ]
    y = 360
    for name, status, val, color, note in rows:
        rounded(d, [80, y, W - 80, y + 330])
        d.text((130, y + 40), name, font=font(48), fill=WHITE)
        d.ellipse([900, y + 52, 930, y + 82], fill=color)
        d.text((948, y + 46), status, font=font(36, False), fill=color)
        d.text((130, y + 130), val, font=font(88), fill=color)
        d.text((130, y + 250), note, font=font(32, False), fill=GREY)
        y += 360
    d.text((80, 1500), "认得到设备 ≠ 能用；", font=font(46, False), fill=WHITE)
    d.text((80, 1560), "一算矩阵乘法就崩。", font=font(46, False), fill=WHITE)
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-03.png"))


def card_quality():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "质量 · Qwen4 补充测试")
    d.text((80, 210), "不只是快，还得答得对", font=font(60), fill=WHITE)
    rows = [
        ("知识基准", "97%", "100 题：常识/科学/历史/编程/中文文史", CYAN),
        ("指令遵循", "93%", "30 题：格式 / 负向 / 多约束", ORANGE),
        ("工具调用", "通过", "正确产出 get_weather({\"city\":\"北京\"})", GREEN),
        ("复读/空答", "0", "关闭思考通道后未出现", GREEN),
    ]
    y = 330
    for name, val, note, color in rows:
        rounded(d, [80, y, W - 80, y + 230])
        d.text((130, y + 40), name, font=font(44), fill=WHITE)
        d.text((130, y + 116), note, font=font(30, False), fill=GREY)
        d.text((740, y + 50), val, font=font(86), fill=color)
        y += 260
    rounded(d, [80, 1420, W - 80, 1640])
    d.text((130, 1450), "对照 Qwen3.8-Flash-Next", font=font(34, False), fill=GREY)
    d.text((130, 1510), "知识 89%   指令 97%", font=font(60), fill=WHITE)
    d.text((130, 1590), "Qwen4 知识更强，Qwen3.8 指令更稳", font=font(28, False), fill=GREY)
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-04.png"))


def card_truth():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "比跑分更重要的坑")
    d.text((80, 240), "核显的显存", font=font(96), fill=WHITE)
    d.text((80, 360), "就是内存", font=font(150), fill=ORANGE)
    rounded(d, [80, 620, W - 80, 1040])
    d.text((130, 670), "加载 Qwen4（1M 上下文）", font=font(42, False), fill=GREY)
    d.text((130, 740), "系统可用内存", font=font(52), fill=WHITE)
    d.text((130, 820), "94.6 GB  →  44.4 GB", font=font(72), fill=CYAN)
    d.text((130, 940), "显存池与系统内存，物理上是同一块", font=font(30, False), fill=GREY)
    rounded(d, [80, 1090, W - 80, 1450])
    d.text((130, 1140), "所以不能共存", font=font(52), fill=WHITE)
    d.text((130, 1220), "常驻引擎 68.6GB（私有 81.4GB）", font=font(32, False), fill=GREY)
    d.text((130, 1280), "Qwen4 约 34GB", font=font(54), fill=CYAN)
    d.text((130, 1360), "同开时可用内存 0GB，重度换页，实际不可用", font=font(28, False), fill=ORANGE)
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-05.png"))


def card_end():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "结论")
    d.text((80, 250), "Vulkan 能用", font=font(105), fill=GREEN)
    d.text((80, 390), "ROCm 目前是坑", font=font(95), fill=RED)
    d.text((80, 580), "想快：选小模型 > 等驱动", font=font(56), fill=WHITE)
    rounded(d, [80, 740, W - 80, 1260])
    d.text((130, 790), "实测数据（AI Max 395）", font=font(36, False), fill=GREY)
    lines = [
        "Qwen3.8  引擎      39.4 tok/s",
        "Qwen3.6  20.6GB   62.0 tok/s",
        "Qwen4    32.8GB   46.0 tok/s",
        "ROCm     崩溃     0xC0000005",
        "CPU      —        20.5 tok/s",
    ]
    y = 862
    for ln in lines:
        d.text((130, y), ln, font=font(38, False), fill=WHITE)
        y += 62
    d.text((80, 1360), "完整报告与复现命令：见评论区置顶", font=font(34, False), fill=GREY)
    d.text((80, 1440), "所有数字均为本机实测，不保证你的机器一致", font=font(28, False), fill=GREY)
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-11.png"))


for fn in (card_cover, card_speed, card_platform, card_quality, card_truth, card_end):
    fn()
print("done", sorted(os.listdir(OUT)))
def card_1m():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "1M 上下文实测")
    d.text((80, 210), "1,048,576 token", font=font(72), fill=WHITE)
    d.text((80, 300), "真的能开吗？", font=font(72), fill=CYAN)
    rows = [
        ("1M 加载", "成功", "16 秒", GREEN),
        ("加载后内存", "94.6 → 44.4GB", "模型+KV 约 50GB", ORANGE),
        ("召回 60,538 tok", "命中", "132 秒", GREEN),
        ("召回 181,464 tok", "命中", "650 秒", GREEN),
        ("长文预填充", "280–460 tok/s", "1M 约 1 小时", ORANGE),
    ]
    y = 430
    for name, val, note, color in rows:
        rounded(d, [80, y, W - 80, y + 190])
        d.text((130, y + 34), name, font=font(40), fill=WHITE)
        d.text((130, y + 100), note, font=font(28, False), fill=GREY)
        d.text((690, y + 50), val, font=font(46), fill=color)
        y += 210
    d.text((80, 1500), "能开、能召回，但预填充太慢", font=font(40, False), fill=WHITE)
    d.text((80, 1560), "适合塞长文档慢慢问，不适合日常聊天", font=font(32, False), fill=GREY)
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-06.png"))


card_1m()

def card_limit():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "极限注意力 · 实测")
    d.text((80, 200), "Qwen4 1M 窗口，", font=font(60), fill=WHITE)
    d.text((80, 282), "按 Qwen3.8 阶梯测", font=font(60), fill=CYAN)

    rounded(d, [80, 400, W - 80, 760])
    d.text((130, 430), "Qwen3.8（窗口 262,144）", font=font(30, False), fill=GREY)
    d.text((130, 486), "4k–320k 字符全部命中", font=font(34), fill=WHITE)
    d.text((130, 546), "480k 字符被拒绝（超窗）", font=font(34), fill=WHITE)
    d.text((130, 640), "验证到 177,340 token", font=font(44), fill=CYAN)

    rounded(d, [80, 800, W - 80, 1230])
    d.text((130, 830), "Qwen4（窗口 1,048,576）", font=font(30, False), fill=GREY)
    d.text((130, 890), "4k–480k 字符全部命中", font=font(34), fill=WHITE)
    d.text((130, 990), "291,262", font=font(92), fill=GREEN)
    d.text((130, 1110), "token 仍能召回隐藏编号", font=font(28, False), fill=GREY)

    d.text((80, 1330), "比 Qwen3.8 多召回 114k token", font=font(34), fill=ORANGE)
    d.text((80, 1400), "480k 字符耗时 19 分钟", font=font(28, False), fill=GREY)
    d.text((80, 1450), "日常仍建议 ≤ 200k，1M 预填充约 1 小时", font=font(28, False), fill=GREY)
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-07.png"))


def card_compare():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "Qwen4 vs Qwen3.8")
    d.text((80, 210), "同一台机器，谁更强？", font=font(60), fill=WHITE)
    rows = [
        ("上下文", "1,048,576", "262,144", CYAN),
        ("生成 tok/s", "46.0", "39.4", CYAN),
        ("知识 100 题", "97%", "89%", CYAN),
        ("指令 30 题", "93%", "97%", ORANGE),
        ("复读/空答", "0", "11%", CYAN),
        ("常驻内存", "约 34GB", "约 69GB", WHITE),
    ]
    y = 300
    for name, a, b, color in rows:
        rounded(d, [80, y, W - 80, y + 150])
        d.text((130, y + 48), name, font=font(38), fill=GREY)
        d.text((600, y + 44), a, font=font(42), fill=color)
        d.text((850, y + 44), b, font=font(42), fill=WHITE)
        y += 170
    d.text((80, 1420), "知识/窗口/不复读 → Qwen4", font=font(36), fill=WHITE)
    d.text((80, 1480), "指令更强，但内存最大 → Qwen3.8", font=font(32), fill=WHITE)
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-08.png"))


card_limit()
card_compare()


def card_method():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "方法与局限 · 先看这个")
    d.text((80, 210), "这些数字怎么来的", font=font(60), fill=WHITE)
    rows = [
        ("速度", "llama-bench pp512 / tg128，重复 2 次"),
        ("引擎模型", "HTTP API，输出 400 token 折算"),
        ("长文召回", "中间埋编号，问编号是什么"),
        ("知识", "100 题关键词判分（各 20 题）"),
        ("指令", "30 题代码判定（格式/负向/多约束）"),
    ]
    y = 330
    for name, note in rows:
        rounded(d, [80, y, W - 80, y + 180])
        d.text((130, y + 34), name, font=font(40), fill=CYAN)
        d.text((130, y + 100), note, font=font(28, False), fill=WHITE)
        y += 200

    d.text((80, 1390), "必须知道的局限", font=font(36), fill=ORANGE)
    limits = [
        "· Qwen3.6 只测速度，质量未测",
        "· Qwen3.5 无本地 GGUF，未测",
        "· 1M 上下文未跑满，极限为类推",
        "· 速度项 r=2，质量项单次运行",
        "· 测速必须独占：两服务共存会慢约 20%",
    ]
    y = 1450
    for l in limits:
        d.text((80, y), l, font=font(28, False), fill=GREY)
        y += 46
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-09.png"))


card_method()


def card_mtp():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "MTP 多 token 预测")
    d.text((80, 210), "开 MTP 能快多少？", font=font(62), fill=WHITE)
    rounded(d, [80, 340, W - 80, 760])
    d.text((130, 380), "基线（无 MTP）", font=font(34, False), fill=GREY)
    d.text((130, 440), "45.0 tok/s", font=font(96), fill=WHITE)
    d.text((130, 580), "三次：46.7 / 45.9 / 42.4", font=font(28, False), fill=GREY)
    rounded(d, [80, 800, W - 80, 1220])
    d.text((130, 840), "开启 MTP（草稿模型）", font=font(34, False), fill=GREY)
    d.text((130, 900), "48.8 tok/s", font=font(96), fill=GREEN)
    d.text((130, 1040), "三次：50.0 / 48.4 / 47.9", font=font(28, False), fill=GREY)
    d.text((130, 1120), "提升约 +8%", font=font(44), fill=ORANGE)
    d.text((80, 1300), "MTP 头：1.87GiB，多占显存", font=font(32, False), fill=GREY)
    d.text((80, 1360), "用法：llama-server -m 主模型 -md mtp.gguf", font=font(30, False), fill=GREY)
    d.text((80, 1440), "草稿接受率 42%，净收益 8%", font=font(38), fill=WHITE)
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-10.png"))


card_mtp()

def card_overview():
    img = bg(); d = ImageDraw.Draw(img)
    header(d, "总览 · AI Max 395")
    d.text((80, 200), "三个模型，一张表", font=font(60), fill=WHITE)

    cols = [80, 470, 680, 880]
    d.text((cols[1], 300), "Qwen3.8", font=font(26), fill=GREY)
    d.text((cols[2], 300), "Qwen3.6", font=font(26), fill=GREY)
    d.text((cols[3], 300), "Qwen4", font=font(26), fill=GREY)

    rows = [
        ("解码 tok/s", "39.4*", "62.0", "46.0", 2),
        ("知识 100 题", "89%", "—", "97%", 3),
        ("指令 30 题", "97%", "—", "93%", 1),
        ("上下文", "262,144", "—", "1,048,576", 3),
        ("长文召回", "177,340", "—", "291,262", 3),
        ("常驻内存", "81.4GB", "—", "33.9GB", 3),
    ]
    y = 350
    for name, a, b, c, best in rows:
        rounded(d, [80, y, W - 80, y + 170])
        d.text((120, y + 60), name, font=font(28), fill=GREY)
        vals = [a, b, c]
        for i2, v in enumerate(vals):
            color = GREEN if (best == i2 + 1) else WHITE
            d.text((cols[i2 + 1], y + 56), v, font=font(30), fill=color)
        y += 190

    d.text((80, 1520), "* Qwen3.8 解码为 API 端到端口径", font=font(24, False), fill=GREY)
    d.text((80, 1560), "其余为 llama-bench tg128；绿色为该行最优", font=font(24, False), fill=GREY)
    footer(d)
    img.save(os.path.join(OUT, "qwen4-aimax395-12.png"))


card_overview()
