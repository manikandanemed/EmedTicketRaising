/**
 * Original file name for a stored attachment URL.
 * New uploads are "<guid>__<original name>.<ext>"; old ones are plain "<guid>.<ext>".
 */
export const getAttachmentDisplayName = (url: string): string => {
  let seg = url.substring(url.lastIndexOf('/') + 1);
  try { seg = decodeURIComponent(seg); } catch { /* keep raw segment */ }
  const i = seg.indexOf('__');
  return i >= 0 ? seg.substring(i + 2) : seg;
};
