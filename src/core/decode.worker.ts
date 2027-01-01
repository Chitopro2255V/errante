import { bitmap } from './decode';

interface Ask { id: number; url: string; priority: RequestPriority }
const port = self as unknown as { onmessage: (ev: MessageEvent<Ask>) => void; postMessage(m: unknown, move?: Transferable[]): void };
port.onmessage = ({ data: { id, url, priority } }) => {
  bitmap(url, priority).then((bmp) => port.postMessage({ id, bmp }, [bmp]), (err) => port.postMessage({ id, error: String(err) }));
};
