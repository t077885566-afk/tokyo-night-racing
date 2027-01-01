// Layout of signs.webp, shared by the game and by tools/signs.
export const SIZE=2048
/** x, y, w, h of every design: 16 tall, 12 billboards, 16 long. */
export const TILES=[...Array.from({length:16},(_,i)=>[i*128,0,128,768]),...Array.from({length:12},(_,i)=>[i%4*512,768+(i>>2)*256,512,256]),...Array.from({length:16},(_,i)=>[i%4*512,1536+(i>>2)*128,512,128])]
/** Designs made of glass tubes. */
export const NEON=[2,5,9,13,17,21,24,30,34,38,42]
/** Unlettered metal: frames and posts. */
export const METAL=250
