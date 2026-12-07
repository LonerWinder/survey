#!/usr/bin/env python3
"""
resize_png.py

將指定資料夾內所有 PNG 圖片放大成指定倍數（預設 5 倍）。

使用方式：
    python resize_png.py <資料夾路徑> [--scale 5] [--output 輸出資料夾]

範例：
    python resize_png.py ./images
    python resize_png.py ./images --scale 3
    python resize_png.py ./images --output ./images_big

說明：
- 預設會把放大後的圖片存到「原資料夾/resized」子資料夾內，不會覆蓋原始檔案。
- 若想直接覆蓋原始檔案，加上 --overwrite 參數。
- 需要先安裝 Pillow 套件：pip install pillow
"""

import argparse
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    print("錯誤：找不到 Pillow 套件，請先執行：pip install pillow")
    sys.exit(1)


def resize_images(folder: Path, scale: float, output_folder: Path, overwrite: bool):
    png_files = sorted(folder.glob("*.png")) + sorted(folder.glob("*.PNG"))
    # 去除重複（大小寫不同系統可能重複列出）
    png_files = sorted(set(png_files))

    if not png_files:
        print(f"在「{folder}」中找不到任何 PNG 圖片。")
        return

    if not overwrite:
        output_folder.mkdir(parents=True, exist_ok=True)

    print(f"找到 {len(png_files)} 張 PNG 圖片，開始放大 {scale} 倍...")

    for i, img_path in enumerate(png_files, 1):
        try:
            with Image.open(img_path) as img:
                new_width = round(img.width * scale)
                new_height = round(img.height * scale)
                resized = img.resize((new_width, new_height), Image.LANCZOS)

                if overwrite:
                    save_path = img_path
                else:
                    save_path = output_folder / img_path.name

                resized.save(save_path)
                print(f"[{i}/{len(png_files)}] {img_path.name}: "
                      f"{img.width}x{img.height} -> {new_width}x{new_height}  已儲存至 {save_path}")
        except Exception as e:
            print(f"[{i}/{len(png_files)}] 處理 {img_path.name} 時發生錯誤：{e}")

    print("完成！")


def main():
    parser = argparse.ArgumentParser(description="將資料夾內所有 PNG 圖片放大指定倍數")
    parser.add_argument("folder", type=str, help="包含 PNG 圖片的資料夾路徑")
    parser.add_argument("--scale", type=float, default=5.0, help="放大倍數（預設 5）")
    parser.add_argument("--output", type=str, default=None,
                         help="輸出資料夾（預設為 原資料夾/resized）")
    parser.add_argument("--overwrite", action="store_true",
                         help="直接覆蓋原始檔案（預設不會覆蓋，會另存到輸出資料夾）")

    args = parser.parse_args()

    folder = Path(args.folder).expanduser().resolve()
    if not folder.is_dir():
        print(f"錯誤：「{folder}」不是有效的資料夾。")
        sys.exit(1)

    if args.output:
        output_folder = Path(args.output).expanduser().resolve()
    else:
        output_folder = folder / "resized"

    resize_images(folder, args.scale, output_folder, args.overwrite)


if __name__ == "__main__":
    main()
