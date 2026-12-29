// HDR 顯示：畫面照常用 WebGL2 畫完，再交給 WebGPU 的高亮度畫布，只把很亮的部分（霓虹、車燈）推過一般白色。
// 螢幕和瀏覽器都支援才出現這個設定。不動光影著色器；關掉就完全不經過這裡。對照頁在 hdr/。
export const hdrSupported = () => !!navigator.gpu && matchMedia('(dynamic-range: high)').matches;
const CODE = `
@group(0) @binding(0) var<uniform> k: f32; @group(0) @binding(1) var t: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, 1.0 - f32(i & 2u) * 2.0, 0.0, 1.0); }
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f { let c = textureLoad(t, vec2i(p.xy), 0).rgb; return vec4f(c * k, 1.0); }`; // 加亮哪裡已經在最後一道著色器決定，這裡只把除掉的峰值乘回來
/** 建立蓋在 src 畫布上的高亮度畫布。失敗回傳 null；顯卡中途出問題會自己撤掉並呼叫 lost */
export async function makeHDR(src, lost) {
  const ad = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!ad) return null;
  const dev = await ad.requestDevice(), c = document.createElement('canvas'); c.id = 'glx'; c.setAttribute('aria-hidden', 'true');
  const ctx = c.getContext('webgpu'); if (!ctx) return null;
  ctx.configure({ device: dev, format: 'rgba16float', toneMapping: { mode: 'extended' }, alphaMode: 'opaque' });
  if (ctx.getConfiguration && ctx.getConfiguration().toneMapping?.mode !== 'extended') { dev.destroy(); return null; }
  const mod = dev.createShaderModule({ code: CODE }), pipe = dev.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: 'fs', targets: [{ format: 'rgba16float' }] } });
  const ub = dev.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  let tex = null, bg = null, dead = false;
  const off = () => { if (dead) return; dead = true; c.remove(); tex?.destroy(); dev.destroy(); };
  dev.lost.then(() => { if (!dead) { off(); lost?.(); } });
  src.after(c);
  return {
    canvas: c, off,
    /** 必須和 WebGL 畫圖在同一個工作裡呼叫（畫布內容只保留到那時） */
    /** peak＝線性亮度是一般白色的幾倍；畫布裡存的是開過 2.2 次方根的值 */
    frame(peak) {
      const k = Math.pow(peak || 1, 1 / 2.2);
      const w = src.width, h = src.height; if (dead || !w || !h) return;
      if (!tex || tex.width !== w || tex.height !== h) { tex?.destroy(); c.width = w; c.height = h; tex = dev.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT }); bg = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ub } }, { binding: 1, resource: tex.createView() }] }); }
      dev.queue.writeBuffer(ub, 0, new Float32Array([k])); dev.queue.copyExternalImageToTexture({ source: src }, { texture: tex }, [w, h]);
      const e = dev.createCommandEncoder(), p = e.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }] }); p.setPipeline(pipe); p.setBindGroup(0, bg); p.draw(3); p.end(); dev.queue.submit([e.finish()]);
    },
  };
}
