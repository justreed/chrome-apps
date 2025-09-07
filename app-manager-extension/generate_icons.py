from PIL import Image, ImageDraw, ImageFont
import os

def create_icon(size):
    # Create a new image with a blue gradient background
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Draw a rounded rectangle background
    padding = size // 8
    draw.rounded_rectangle(
        [(padding, padding), (size - padding, size - padding)],
        radius=size // 6,
        fill=(41, 98, 255),  # Chrome blue
        outline=(30, 70, 200),
        width=max(1, size // 32)
    )
    
    # Draw server/app icon (simplified)
    center = size // 2
    box_size = size // 3
    
    # Draw server box
    draw.rectangle(
        [(center - box_size//2, center - box_size//2 + size//10),
         (center + box_size//2, center + box_size//2 + size//10)],
        fill=(255, 255, 255),
        outline=(200, 200, 200),
        width=max(1, size // 64)
    )
    
    # Draw status indicator dots
    dot_size = max(2, size // 16)
    dot_y = center + size//20
    for i, color in enumerate([(46, 204, 64), (255, 220, 0), (255, 65, 54)]):
        dot_x = center - box_size//3 + (i * box_size//3)
        draw.ellipse(
            [(dot_x - dot_size//2, dot_y - dot_size//2),
             (dot_x + dot_size//2, dot_y + dot_size//2)],
            fill=color
        )
    
    return img

# Create icons in different sizes
sizes = [16, 48, 128]
os.makedirs('app-manager-extension/icons', exist_ok=True)

for size in sizes:
    icon = create_icon(size)
    icon.save(f'app-manager-extension/icons/icon{size}.png', 'PNG')
    print(f"Created icon{size}.png")

print("Icons generated successfully!")