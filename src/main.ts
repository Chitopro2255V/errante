import { Engine } from './engine';
import './styles/main.css';

const engine = new Engine(document.querySelector<HTMLCanvasElement>('#vista')!);
const tierra = engine.solar.get('tierra')!;
engine.solar.tick();
engine.rig.place(tierra, engine.rig.arrival(tierra, engine.starDir(tierra)));
if (!new URLSearchParams(location.search).has('manual')) engine.start();
Object.assign(window, { __p: engine });
void engine.load();
