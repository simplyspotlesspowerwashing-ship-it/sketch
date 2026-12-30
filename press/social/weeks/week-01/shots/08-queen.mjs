import rook from '../../../tools/rook.mjs';
export default rook({ seconds: 11, fen: '6k1/5pp1/7p/3q4/8/8/5PPP/3R2K1', own: { d5: [1, 4], d6: [1, 4], e5: [1, 4] }, cash: [800, 900], turn: 0,
  async play(g, sq, st) { st.mark([[sq('d1'), 'pick'], [sq('d2'), 'go'], [sq('d3'), 'go'], [sq('d4'), 'go'], [sq('d5'), 'go']]); st.setLift(sq('d1')); await st.wait(4.6); st.setLift(-1); await g.doMove({ from: sq('d1'), to: sq('d5') }); g.draw(); },
  cam: (t) => (t < 4.7 ? { yaw: 0, pitch: 1.0 - t * .02, dist: 17 - t * .5, x: -.3, y: 0, z: 1.5 } : t < 5.6 ? { yaw: .06, pitch: .85, dist: 12.5, x: -.4, y: 0, z: .3 } : { yaw: .62, pitch: .4, dist: 8.4, x: -.1, y: .5, z: -.7 }) });
