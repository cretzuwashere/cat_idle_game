// Scenes 1 to 6: from the coffee table to the street. Loaded with the game.
import type { CatId } from '../engine/types.ts';
import { CatArt } from './cats.tsx';
import type { Kids } from './kit.tsx';
import { CREAM, D, Frame, GLOW, Home, LAMP, LAMP2, MoonAt, N, Roofs, ROSE, Sil, Sky, Smoke, Stars, W, W2, W3 } from './scene-kit.tsx';

const Room = ({ children }: { children?: Kids }) => <><path d="M0 0H400V240H0Z" fill="#4a3557" /><path d="M0 0H400V190H0Z" fill="#573d60" /><g stroke="#634768" stroke-width="5">{[30, 70, 110, 150, 190, 230, 270, 310, 350, 390].map((x) => <path key={x} d={`M${x} 0V188`} />)}</g><path d="M0 188H400V240H0Z" fill={W3} /><path d="M0 188H400" stroke="#7a566f" stroke-width="4" /><path d="M0 206H400M0 225H400" stroke="#3f2630" stroke-width="1.5" />{children}</>;
const Window = ({ x, y, w, h, children }: { x: number; y: number; w: number; h: number; children: Kids }) => (
  <g transform={`translate(${x} ${y})`}>
    <svg x="0" y="0" width={w} height={h} viewBox={`0 0 ${w} ${h}`}><path d={`M0 0H${w}V${h}H0Z`} fill={D} /><path d={`M0 ${h * .55}H${w}V${h}H0Z`} fill="var(--art-dusk-2)" />{children}</svg>
    <path d={`M0 0H${w}V${h}H0ZM${w / 2} 0V${h}M0 ${h * .5}H${w}`} fill="none" stroke={CREAM} stroke-width="5" /><path d={`M-7 ${h + 3}H${w + 7}`} stroke={GLOW} stroke-width="6" stroke-linecap="round" />
    <path d={`M-12-8Q4 ${h * .5}-14 ${h + 14}L-22 ${h + 14}V-8ZM${w + 12}-8Q${w - 4} ${h * .5} ${w + 14} ${h + 14}H${w + 22}V-8Z`} fill={ROSE} /><path d={`M-26-9H${w + 26}`} stroke={W2} stroke-width="4" stroke-linecap="round" />
  </g>
);
const Lamp = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><path d="M-22-60-80 60H80L22-60Z" fill={LAMP} opacity=".12" /><circle cy="-56" r="60" fill={LAMP} opacity=".1" /><path d="M-2-56H2V0H-2Z" fill={W2} /><path d="M-14 0H14L10-5H-10Z" fill={W2} /><path d="M-14-84H14L24-54H-24Z" fill={LAMP} /><path d="M-14-84H-7L-13-54H-24Z" fill={GLOW} /></g>;
const Cat = ({ c, p, x, y, s }: { c: CatId; p: 'shove' | 'nap' | 'stare' | 'knead'; x: number; y: number; s: number }) => <g transform={`translate(${x} ${y - s * .98})`}><CatArt cat={c} posture={p} size={s} /></g>;
const Dish = ({ x, y, c = CREAM }: { x: number; y: number; c?: string }) => <path d={`M${x - 11} ${y - 5}H${x + 11}Q${x + 8} ${y} ${x + 4} ${y}H${x - 4}Q${x - 8} ${y} ${x - 11} ${y - 5}Z`} fill={c} />;
const Books = ({ x, y, n = 6 }: { x: number; y: number; n?: number }) => <g stroke-width="5">{Array.from({ length: n }, (_, i) => <path key={i} d={`M${x + i * 6} ${y}v${-14 - ((i * 7) % 5) * 2}`} stroke={['#b84f55', '#4f7f8f', '#d9a24a', '#6d5b96', '#6f9a6a'][(i + n) % 5]} />)}</g>;

const Table = () => <Frame><Room />
  <Window x={226} y={22} w={104} h={104}><Stars n={16} h={60} /><MoonAt stage={1} x={76} y={27} /><Roofs y={104} n={16} s={.8} /></Window>
  <Lamp x={46} y={188} /><ellipse cx="190" cy="222" rx="150" ry="13" fill={ROSE} opacity=".45" />
  <path d="M92 176H110L104 222H96ZM276 176H294L290 222H282Z" fill={W2} /><path d="M74 166H312V178H74Z" fill={W} /><path d="M76 167H310" stroke={GLOW} stroke-width="2" opacity=".7" /><path d="M96 178H290V183H96Z" fill={W3} />
  <Cat c="cat_pudding" p="shove" x={128} y={168} s={92} /><Dish x={238} y={166} /><Dish x={300} y={166} c="#9fc3cf" /></Frame>;

const Living = () => <Frame><Room />
  <Window x={42} y={26} w={84} h={92}><Stars n={12} h={50} /><MoonAt stage={2} x={60} y={24} /><Roofs y={92} n={18} s={.7} /></Window>
  <path d="M170 60H262V188H170Z" fill={W2} /><path d="M176 66H256V98H176ZM176 104H256V136H176ZM176 142H256V184H176Z" fill={W3} /><Books x={182} y={98} n={9} /><Books x={190} y={136} n={6} /><Books x={180} y={184} n={11} />
  <Lamp x={294} y={188} />
  <path d="M10 150Q10 138 22 138H132Q144 138 144 150V200H10Z" fill="#7d4a68" /><path d="M2 166Q2 156 12 156T22 166V204H2ZM132 166Q132 156 142 156T152 166V204H132Z" fill="#965878" /><path d="M22 172H132V204H22Z" fill="#8a5070" />
  <path d="M318 186H330V216H318ZM374 186H386V216H374Z" fill={W2} /><path d="M308 178H398V188H308Z" fill={W} /><Dish x={332} y={178} /><Dish x={332} y={173} c="#9fc3cf" /><Cat c="cat_professor" p="stare" x={176} y={62} s={54} /><Cat c="cat_dumpling" p="nap" x={44} y={175} s={66} /></Frame>;

const Wall = () => <Frame><Room />
  <path d="M0 96H86V188H0Z" fill="#5f7f86" /><path d="M0 90H92V98H0Z" fill={CREAM} /><path d="M8 106H40V182H8ZM48 106H80V182H48Z" fill="#7797a0" /><path d="M12 90V72H26V90ZM34 90V68H48V90Z" fill="#dfe9ea" /><path d="M14 88V78H24V88ZM36 88V74H46V88Z" fill={ROSE} />
  <path d="M100 60H172V188H100Z" fill={W2} /><path d="M106 65H166V76H106ZM106 82H166V112H106ZM106 118H166V148H106ZM106 154H166V184H106Z" fill={W3} /><Books x={118} y={112} n={6} /><Books x={111} y={148} n={9} /><Books x={124} y={184} n={5} />
  <path d="M190 118H290V188H190Z" fill="var(--art-brick)" /><path d="M208 136H272V188H208Z" fill="#2a1a26" /><path d="M226 188Q220 168 238 154 236 166 246 164 256 172 252 188Z" fill={LAMP2} /><path d="M232 188Q230 176 240 168 248 178 246 188Z" fill={GLOW} /><path d="M182 108H298V119H182Z" fill={CREAM} /><path d="M196 108V88H212V108ZM222 108V82H240V108ZM264 108V86H280V108Z" fill="#d9a24a" /><path d="M199 105V91H209V105ZM225 105V85H237V105ZM267 105V89H277V105Z" fill="#8fb3b0" />
  <Window x={214} y={14} w={56} h={50}><Stars n={6} h={30} /><MoonAt stage={3} x={41} y={15} /></Window>
  <path d="M312 36H392V188H312Z" fill="#7f5c6c" /><path d="M306 30H398V40H306Z" fill="#a57f86" /><path d="M318 48H350V182H318ZM354 48H386V182H354Z" fill="#6a4a5c" /><path d="M326 18H372V30H326Z" fill="#b5663f" /><path d="M342 14H356V18H342Z" fill={W2} />
  <Cat c="cat_pudding" p="shove" x={106} y={62} s={52} /><Cat c="cat_professor" p="knead" x={20} y={186} s={64} /></Frame>;

const Attic = () => <Frame><path d="M0 0H400V240H0Z" fill="#2c2140" /><path d="M200-30 420 170V240H-20V170Z" fill="#4c3650" />
  <g stroke="#5f4456" stroke-width="3">{[60, 84, 108, 132, 156].map((y) => <path key={y} d={`M${200 - (y + 30) * 1.05} ${y}H${200 + (y + 30) * 1.05}`} />)}</g>
  <circle cx="200" cy="74" r="33" fill={CREAM} /><circle cx="200" cy="74" r="27" fill={D} /><MoonAt stage={4} x={206} y={70} /><path d="M200 47V101M173 74H227" stroke={CREAM} stroke-width="3.5" />
  <path d="M200-20 0 164M200-20 400 164" stroke={W2} stroke-width="16" /><path d="M200-26-6 164" stroke={GLOW} stroke-width="1.6" opacity=".5" /><path d="M74 118H326" stroke={W} stroke-width="13" /><path d="M74 112H326" stroke={GLOW} stroke-width="1.6" opacity=".6" /><path d="M110 118V196M290 118V196" stroke={W2} stroke-width="11" />
  <path d="M0 194H400V240H0Z" fill={W3} /><path d="M0 194H400" stroke={W} stroke-width="3" /><g><path d="M20 160H74V200H20ZM36 130H80V160H36ZM318 164H376V202H318ZM334 138H372V164H334Z" fill="#c99a63" /><path d="M42 160H52V174H42ZM54 130H62V142H54ZM342 164H352V178H342ZM350 138H357V148H350Z" fill="#f0dcae" /></g>
  <path d="M200 118V134" stroke={W3} stroke-width="1.5" /><circle cx="200" cy="140" r="30" fill={LAMP} opacity=".16" /><circle cx="200" cy="139" r="5.5" fill={GLOW} /><Cat c="cat_dumpling" p="nap" x={236} y={113} s={62} /><Cat c="cat_pudding" p="stare" x={132} y={204} s={78} /></Frame>;

const Outside = () => <Frame><Sky /><Stars n={40} /><MoonAt stage={5} x={312} y={56} /><Roofs y={186} salt={4} lit={.12} fill="#3a4078" /><path d="M0 186Q200 166 400 190V240H0Z" fill="#2c3a5c" /><path d="M0 206Q200 190 400 212V240H0Z" fill="#222c4c" />
  <path d="M220 58H238V96H220Z" fill="var(--art-brick)" /><Smoke x={229} y={48} /><path d="M106 116H254V204H106Z" fill="#5b5486" /><path d="M90 118 180 50 270 118Z" fill="#372f5c" /><path d="M90 118 180 50" stroke={GLOW} stroke-width="2" opacity=".5" /><path d="M122 132H154V162H122ZM166 72H194V94H166Z" fill={N} opacity=".55" />
  <path d="M196 130H238V166H196Z" fill={LAMP} /><circle cx="217" cy="148" r="44" fill={LAMP} opacity=".14" /><path d="M217 130V166M196 148H238" stroke={W2} stroke-width="3" /><Sil x={226} y={166} s={.75} /><path d="M192 167H242" stroke={CREAM} stroke-width="3.5" /><path d="M136 204V176Q147 166 158 176V204Z" fill={ROSE} /><path d="M196 204 242 170H290L330 214H150Z" fill={LAMP} opacity=".1" />
  <path d="M0 214H88M280 214H400M8 204V224M28 204V224M48 204V224M68 204V224M300 204V224M322 204V224M344 204V224M366 204V224M388 204V224" stroke="#6b6699" stroke-width="3.5" stroke-linecap="round" /></Frame>;

export const Lantern = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><circle cy="-44" r="17" fill={LAMP} opacity=".22" /><path d="M0 0V-38" stroke={N} stroke-width="2.6" /><path d="M-4-49H4L3-38H-3Z" fill={GLOW} /><path d="M-6-49 0-54 6-49Z" fill={N} /></g>;
const Street = () => <Frame><Sky /><Stars n={36} /><MoonAt stage={6} x={296} y={50} /><Roofs y={170} salt={8} lit={.2} fill="#3a4078" /><path d="M0 168H400V240H0Z" fill="#262d50" />
  {[0, 1, 2, 3, 4, 5].map((i) => <Home key={i} x={36 + i * 66} y={194 - (i % 2) * 3} s={1.45 + (i % 3) * .12} i={i} lit={i < 4 ? 3 - (i % 2) : 0} />)}
  <path d="M0 194H400V212H0Z" fill="#3b4272" /><path d="M0 212H400V240H0Z" fill="#1d2342" /><path d="M10 227H60M100 227H150M190 227H240M280 227H330M370 227H400" stroke="#5a619a" stroke-width="3" /><Lantern x={69} y={210} /><Lantern x={201} y={210} /><Lantern x={333} y={210} /><Sil x={140} y={211} s={.8} /></Frame>;

export const EARLY = [Table, Living, Wall, Attic, Outside, Street];
