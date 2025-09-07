#!/usr/bin/env python3
"""Create simple icon files for the extension"""

from PIL import Image, ImageDraw, ImageFont

# Create icons in different sizes
sizes = [16, 48, 128]
colors = {
    'bg': (103, 126, 234),  # Purple-blue gradient base
    'text': (255, 255, 255)  # White text
}

for size in sizes:
    # Create image
    img = Image.new('RGBA', (size, size), colors['bg'])
    draw = ImageDraw.Draw(img)
    
    # Draw a terminal icon (simplified)
    margin = size // 8
    box_coords = [margin, margin, size - margin, size - margin]
    
    # Draw terminal outline
    draw.rectangle(box_coords, outline=colors['text'], width=max(1, size // 16))
    
    # Draw terminal prompt symbol
    prompt_size = size // 4
    prompt_x = margin + size // 8
    prompt_y = size // 2 - prompt_size // 4
    
    # Draw '>' symbol
    if size >= 48:
        font_size = size // 3
        try:
            font = ImageFont.truetype("arial.ttf", font_size)
        except:
            font = ImageFont.load_default()
        draw.text((size // 3, size // 3), "65", fill=colors['text'], font=font)
    
    # Save icon
    img.save(f'icon{size}.png')
    print(f'Created icon{size}.png')

print('Icons created successfully!')