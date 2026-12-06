// Convierte portadas grandes en el cliente, sin servicios de imágenes de pago.
// Si la conversión no mejora el peso, conservar el original validado.
// opts: quality (calidad WebP), minSaving (fracción mínima de ahorro para usar el WebP),
//       reencodeWebp (false = no volver a comprimir un WebP ya subido: evita pérdida acumulada).
export async function optimizeStudioCover(file, maxWidth=1200, maxHeight=1600, opts={}) {
  const {quality=.85, minSaving=0, reencodeWebp=true}=opts||{};
  if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  if (!reencodeWebp && file.type==='image/webp') return file;
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;
  let bitmap;
  try {
    bitmap=await createImageBitmap(file);
    const factor=Math.min(1,maxWidth/bitmap.width,maxHeight/bitmap.height);
    const width=Math.max(1,Math.round(bitmap.width*factor));
    const height=Math.max(1,Math.round(bitmap.height*factor));
    if (width*height>12000000) return file;
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');if(!ctx)return file;
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(bitmap,0,0,width,height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
    return blob?.type==='image/webp' && blob.size>0 && blob.size<file.size*(1-minSaving) ? blob : file;
  } catch {return file;} finally {bitmap?.close?.();}
}
