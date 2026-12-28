import { Game, PROJ_EVENTS, LAB_EVENTS } from '../js/core/sim.js';
import { GRADES, FK, FACK } from '../js/core/data.js';
Game.EV = [...PROJ_EVENTS, ...LAB_EVENTS];
export { Game, GRADES, FK, FACK };
