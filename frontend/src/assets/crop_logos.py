import os
from PIL import Image

# Setup paths
src_image_path = "/Users/hammadmaqsood/.gemini/antigravity/brain/5bb82eaa-b748-44d3-b1a5-399841a34cfd/media__1780079819486.png"
output_dir = "/Users/hammadmaqsood/Documents/lucky-crown/frontend/src/assets/games"
os.makedirs(output_dir, exist_ok=True)

img = Image.open(src_image_path)
width, height = img.size

# Card dimensions
col_width = width / 7
row_height = height / 3

# Game mapping: (row, col) -> game_id
game_mapping = {
    (0, 0): "orion_stars",
    (0, 1): "game_vault",
    (0, 2): "juwa",
    (0, 3): "juwa_2",
    (0, 4): "game_room",
    (0, 6): "fire_kirin",
    (1, 0): "cash_machine",
    (1, 2): "panda_masters",
    (1, 3): "vblink",
    (1, 5): "milkyway",
    (1, 6): "golden_treasure",
    (2, 0): "ultra_panda",
    (2, 2): "vegas_sweep",
    (2, 4): "egame"
}

print("Cropping game covers...")
for (row, col), game_id in game_mapping.items():
    left = col * col_width
    top = row * row_height
    right = (col + 1) * col_width
    bottom = (row + 1) * row_height
    
    # We crop slightly inside the grid cells to avoid any borders or overlap
    padding_x = 1.5
    padding_y = 1.5
    
    box = (left + padding_x, top + padding_y, right - padding_x, bottom - padding_y)
    cropped = img.crop(box)
    
    output_path = os.path.join(output_dir, f"{game_id}.png")
    cropped.save(output_path, "PNG")
    print(f"Saved {game_id}.png ({cropped.size})")

print("Done cropping all active game covers!")
