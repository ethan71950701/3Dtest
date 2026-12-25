# 把 rec.py 錄的四個鏡頭剪成可無縫循環的短片：python cut.py 影格資料夾 P|L 寬 高 輸出.mp4（需要 imageio-ffmpeg）
import sys, subprocess, imageio_ffmpeg
src, o, W, H, out = sys.argv[1:6]; X = .5; ff = imageio_ffmpeg.get_ffmpeg_exe()
SH = [('air', 12, 88), ('car', 0, 80), ('walk', 0, 100), ('market', 0, 100), ('air', 0, 12)]; I = []; F = ''; t = 0
for i, (n, a, c) in enumerate(SH): I += ['-framerate', '24', '-start_number', str(a), '-i', f'{src}/{n}{o}/%04d.jpg']; F += f'[{i}:v]trim=end_frame={c},setpts=PTS-STARTPTS,scale={W}:{H}:flags=lanczos,setsar=1,format=yuv420p,settb=1/24[v{i}];'
last = 'v0'
for i in range(1, 5): t += SH[i - 1][2] / 24 - X; F += f'[{last}][v{i}]xfade=duration={X if i < 4 else .49}:offset={t:.4f}[x{i}];'; last = f'x{i}'
subprocess.run([ff, '-v', 'error', '-y', *I, '-filter_complex', F[:-1], '-map', f'[{last}]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], check=True)
subprocess.run([ff, '-v', 'error', '-y', '-i', out, '-frames:v', '1', '-q:v', '80', out.replace('.mp4', '.webp')], check=True)
