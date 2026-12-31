import taitonAceConfirmImg from '../assets/taiton-ace-confirm.png';

let bucketConfirmImgWarmed = false;

export function warmBucketAssets(): void {
  if (bucketConfirmImgWarmed || typeof window === 'undefined') return;
  bucketConfirmImgWarmed = true;
  const img = new window.Image();
  img.decoding = 'async';
  img.src = taitonAceConfirmImg;
  void img.decode?.().catch(() => {});
}
