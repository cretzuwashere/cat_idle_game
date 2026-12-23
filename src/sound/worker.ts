// Draws the samples beside the page: the big ones take a slow phone up to a second.
import { drawn, type Take } from './sounds.ts';

onmessage = ({ data }: MessageEvent<Take>) => {
  const samples = drawn(data);
  postMessage(samples, { transfer: [samples.buffer] });
};
