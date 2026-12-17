import React, { useState } from 'react';
import { BookOpen, Shield, Swords, Sparkles, Footprints, AlertTriangle, X, Compass, Coins } from 'lucide-react';
import { SkullFaceIcon, WhiteShieldFaceIcon, BlackShieldFaceIcon } from './PixelIcons';

interface InstructionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstructionsModal: React.FC<InstructionsModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'basics' | 'combat' | 'magic' | 'actions' | 'skills'>('basics');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-4xl max-h-[90vh] hq-panel hq-modal-frame rounded-lg flex flex-col overflow-hidden text-stone-200">
        {/* Retro Header */}
        <div className="bg-gradient-to-r from-red-950 via-stone-900 to-amber-950 px-3 py-2.5 border-b-2 border-amber-600 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BookOpen className="w-6 h-6 text-amber-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold font-pixel text-amber-300 tracking-wider">REGLAS</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-amber-300 hover:bg-stone-800 rounded transition border border-stone-700"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-stone-800 bg-stone-950/70 overflow-x-auto text-xs font-pixel">
          <button
            onClick={() => setActiveTab('basics')}
            className={`px-3 py-2.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
              activeTab === 'basics'
                ? 'border-amber-500 text-amber-400 bg-stone-900'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Compass className="w-4 h-4" />
            BÁSICO
          </button>
          <button
            onClick={() => setActiveTab('actions')}
            className={`px-3 py-2.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
              activeTab === 'actions'
                ? 'border-amber-500 text-amber-400 bg-stone-900'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Footprints className="w-4 h-4" />
            TURNO
          </button>
          <button
            onClick={() => setActiveTab('combat')}
            className={`px-3 py-2.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
              activeTab === 'combat'
                ? 'border-amber-500 text-amber-400 bg-stone-900'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Swords className="w-4 h-4" />
            DADOS
          </button>
          <button
            onClick={() => setActiveTab('magic')}
            className={`px-3 py-2.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
              activeTab === 'magic'
                ? 'border-amber-500 text-amber-400 bg-stone-900'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            MAGIA
          </button>
          <button
            onClick={() => setActiveTab('skills')}
            className={`px-3 py-2.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
              activeTab === 'skills'
                ? 'border-amber-500 text-amber-400 bg-stone-900'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Coins className="w-4 h-4" />
            MEJORAS
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 text-[13px] leading-snug">
          {activeTab === 'basics' && (
            <div className="space-y-2.5">
              <p className="bg-stone-950/60 px-3 py-2.5 border border-stone-800 rounded text-stone-300">
                ⚔️ 4 héroes contra Morcar: cumple la misión y escapa por la escalera 🪜
              </p>

              <div className="grid sm:grid-cols-2 gap-2.5">
                <div className="bg-stone-800/60 p-3 border border-amber-900/60 rounded">
                  <h4 className="font-pixel text-red-400 text-xs mb-1.5">❤️ PV (VIDA)</h4>
                  <p className="text-xs text-stone-300">A 0, el héroe cae (salvo poción o cura al momento).</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-pixel text-stone-300">
                    <span className="px-1.5 py-1 rounded bg-stone-900 border border-stone-700">⚔️ Bárbaro 8</span>
                    <span className="px-1.5 py-1 rounded bg-stone-900 border border-stone-700">🪓 Enano 7</span>
                    <span className="px-1.5 py-1 rounded bg-stone-900 border border-stone-700">🏹 Elfo 6</span>
                    <span className="px-1.5 py-1 rounded bg-stone-900 border border-stone-700">🔮 Mago 4</span>
                  </div>
                </div>

                <div className="bg-stone-800/60 p-3 border border-blue-900/60 rounded">
                  <h4 className="font-pixel text-blue-400 text-xs mb-1.5">🧠 MENTE</h4>
                  <p className="text-xs text-stone-300">Resistencia a la magia de Morcar.</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-pixel text-stone-300">
                    <span className="px-1.5 py-1 rounded bg-stone-900 border border-stone-700">🔮 Mago 6</span>
                    <span className="px-1.5 py-1 rounded bg-stone-900 border border-stone-700">🏹 Elfo 4</span>
                    <span className="px-1.5 py-1 rounded bg-stone-900 border border-stone-700">🪓 Enano 3</span>
                    <span className="px-1.5 py-1 rounded bg-stone-900 border border-stone-700">⚔️ Bárbaro 2</span>
                  </div>
                </div>
              </div>

              <p className="bg-amber-950/20 border border-amber-800/50 px-3 py-2.5 rounded text-xs text-stone-300">
                🌑 <strong className="text-amber-300">Niebla:</strong> cada sala se revela al entrar o abrir su puerta.
              </p>
            </div>
          )}

          {activeTab === 'actions' && (
            <div className="space-y-2.5">
              <p className="bg-stone-950/60 px-3 py-2.5 border border-stone-800 rounded text-stone-300">
                👣 <strong>Movimiento</strong> + <strong>1 acción</strong>, en el orden que quieras.
              </p>

              <div className="space-y-3">
                <div className="flex gap-2.5 bg-stone-800/40 px-3 py-2.5 rounded border border-stone-700">
                  <Footprints className="w-6 h-6 text-emerald-400 shrink-0 mt-1" />
                  <div>
                    <h4 className="font-pixel text-emerald-400 text-xs">👣 MOVER · 2d6</h4>
                    <p className="text-xs text-stone-300 mt-1">
                      Tantas casillas como salgan, en cruz (sin diagonales). Ni muros ni monstruos se atraviesan.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5 bg-stone-800/40 px-3 py-2.5 rounded border border-stone-700">
                  <Swords className="w-6 h-6 text-red-400 shrink-0 mt-1" />
                  <div>
                    <h4 className="font-pixel text-red-400 text-xs">⚔️ ATACAR</h4>
                    <p className="text-xs text-stone-300 mt-1">
                      A un monstruo pegado (o a distancia con ballesta): tira tus dados de ataque.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5 bg-stone-800/40 px-3 py-2.5 rounded border border-stone-700">
                  <Sparkles className="w-6 h-6 text-blue-400 shrink-0 mt-1" />
                  <div>
                    <h4 className="font-pixel text-blue-400 text-xs">✨ HECHIZO</h4>
                    <p className="text-xs text-stone-300 mt-1">
                      Solo Mago y Elfo, con el objetivo a la vista.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5 bg-stone-800/40 px-3 py-2.5 rounded border border-stone-700">
                  <Coins className="w-6 h-6 text-amber-400 shrink-0 mt-1" />
                  <div>
                    <h4 className="font-pixel text-amber-400 text-xs">🪙 TESORO</h4>
                    <p className="text-xs text-stone-300 mt-1">
                      Sin monstruos en la sala: oro o pociones… o una sorpresa. Una vez por sala.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5 bg-stone-800/40 px-3 py-2.5 rounded border border-stone-700">
                  <AlertTriangle className="w-6 h-6 text-yellow-400 shrink-0 mt-1" />
                  <div>
                    <h4 className="font-pixel text-yellow-400 text-xs">⚠️ TRAMPAS</h4>
                    <p className="text-xs text-stone-300 mt-1">
                      Revela trampas sin detonarlas. El Enano las desarma seguro; los demás, con herramientas.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'combat' && (
            <div className="space-y-2.5">
              <p className="bg-stone-950/60 px-3 py-2.5 border border-stone-800 rounded text-stone-300">
                🎲 Dados de combate: 3 símbolos.
              </p>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                <div className="bg-stone-800/80 p-3 border-2 border-stone-600 rounded flex flex-col items-center text-center">
                  <SkullFaceIcon size={36} className="mb-1.5" />
                  <span className="font-pixel text-stone-100 text-xs">💀 CALAVERA ×3</span>
                  <span className="text-[11px] text-red-400 font-bold mt-1">IMPACTO DIRECTO (50%)</span>
                  <p className="text-xs text-stone-300 mt-2">
                    1 herida por calavera al atacar.
                  </p>
                </div>

                <div className="bg-stone-800/80 p-3 border-2 border-amber-600 rounded flex flex-col items-center text-center">
                  <WhiteShieldFaceIcon size={36} className="mb-1.5" />
                  <span className="font-pixel text-amber-300 text-xs">🛡️ BLANCO ×2</span>
                  <span className="text-[11px] text-cyan-400 font-bold mt-1">DEFENSA DE HÉROES (33%)</span>
                  <p className="text-xs text-stone-300 mt-2">
                    Defiende a los héroes: anula 1 calavera.
                  </p>
                </div>

                <div className="bg-stone-800/80 p-3 border-2 border-red-700 rounded flex flex-col items-center text-center">
                  <BlackShieldFaceIcon size={36} className="mb-1.5" />
                  <span className="font-pixel text-red-400 text-xs">⬛ NEGRO ×1</span>
                  <span className="text-[11px] text-rose-500 font-bold mt-1">DEFENSA DE MONSTRUOS (16.7%)</span>
                  <p className="text-xs text-stone-300 mt-2">
                    Defiende a los monstruos: anula 1 calavera.
                  </p>
                </div>
              </div>

              <div className="bg-stone-950 px-3 py-2.5 border border-stone-800 rounded text-xs space-y-1">
                <h4 className="font-pixel text-amber-400 text-[11px]">EJEMPLO</h4>
                <p className="text-stone-300">⚔️ Bárbaro (3 dados): 💀💀🛡️ → 2 impactos</p>
                <p className="text-stone-300">👹 Orco (2 dados): ⬛💀 → bloquea 1</p>
                <p className="text-emerald-400 font-bold">💀2 − ⬛1 = 1 daño → orco fuera</p>
              </div>
            </div>
          )}

          {activeTab === 'magic' && (
            <div className="space-y-2.5">
              <p className="bg-stone-950/60 px-3 py-2.5 border border-stone-800 rounded text-stone-300">
                ✨ 4 elementos × 3 hechizos. Cada uno, 1 vez por misión.
              </p>

              <div className="grid sm:grid-cols-2 gap-2.5">
                <div className="bg-stone-800/60 p-3 border border-red-800 rounded">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xl">🔥</span>
                    <h4 className="font-pixel text-red-400 text-xs">FUEGO</h4>
                  </div>
                  <ul className="text-[11px] space-y-1 text-stone-300 leading-snug">
                    <li>• <strong>Fuego de la Ira:</strong> Causa 1 daño a cualquier monstruo a la vista.</li>
                    <li>• <strong>Balas de Fuego:</strong> Lanza dos esferas que infligen 2 heridas.</li>
                    <li>• <strong>Valor:</strong> Otorga +2 dados de ataque en el siguiente asalto a un héroe.</li>
                  </ul>
                </div>

                <div className="bg-stone-800/60 p-3 border border-emerald-800 rounded">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xl">🪨</span>
                    <h4 className="font-pixel text-emerald-400 text-xs">TIERRA</h4>
                  </div>
                  <ul className="text-[11px] space-y-1 text-stone-300 leading-snug">
                    <li>• <strong>Piel de Roca:</strong> +1 dado de defensa permanente hasta recibir una herida.</li>
                    <li>• <strong>Fuerza Sanadora:</strong> Restaura hasta 4 Puntos de Cuerpo perdidos.</li>
                    <li>• <strong>Atravesar la Roca:</strong> Permite cruzar muros sólidos por un turno.</li>
                  </ul>
                </div>

                <div className="bg-stone-800/60 p-3 border border-blue-800 rounded">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xl">💧</span>
                    <h4 className="font-pixel text-blue-400 text-xs">AGUA</h4>
                  </div>
                  <ul className="text-[11px] space-y-1 text-stone-300 leading-snug">
                    <li>• <strong>Agua Curativa:</strong> Devuelve hasta 4 Puntos de Cuerpo a un héroe.</li>
                    <li>• <strong>Sueño Mágico:</strong> Duerme a un monstruo, impidiéndole actuar o defender.</li>
                    <li>• <strong>Velo de Niebla:</strong> Permite pasar a través de casillas con monstruos.</li>
                  </ul>
                </div>

                <div className="bg-stone-800/60 p-3 border border-cyan-800 rounded">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xl">🌪️</span>
                    <h4 className="font-pixel text-cyan-400 text-xs">AIRE</h4>
                  </div>
                  <ul className="text-[11px] space-y-1 text-stone-300 leading-snug">
                    <li>• <strong>Tempestad:</strong> Paraliza a una criatura durante su turno.</li>
                    <li>• <strong>Viento Veloz:</strong> Duplica los puntos de movimiento obtenidos en dados.</li>
                    <li>• <strong>El Genio:</strong> Invoca a un poderoso espíritu que ataca con 5 dados de combate.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'skills' && (
            <div className="space-y-2.5">
              <p className="bg-stone-950/60 px-3 py-2.5 border border-stone-800 rounded text-stone-300">
                🏅 Botón <strong>MEJORAS</strong>: habilidades y tienda, siempre a mano.
              </p>

              <div className="grid sm:grid-cols-2 gap-2.5">
                <div className="bg-stone-800/60 p-3 border border-amber-700/60 rounded">
                  <h4 className="font-pixel text-amber-400 text-xs mb-1.5">💎 PH Y ORO 🪙</h4>
                  <p className="text-xs text-stone-300">
                    Matar, registrar y completar misiones da 💎 PH y 🪙 oro. Cada héroe tiene su árbol de 3 rangos.
                  </p>
                </div>

                <div className="bg-stone-800/60 p-3 border border-amber-700/60 rounded">
                  <h4 className="font-pixel text-amber-400 text-xs mb-1.5">🛒 ARMERÍA</h4>
                  <p className="text-xs text-stone-300">
                    Armas ⚔️, protecciones 🛡️ y pociones 🧪 a cambio de oro.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-stone-950 px-3 py-2.5 border-t border-stone-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-amber-600 hover:bg-amber-500 text-stone-950 font-pixel text-xs rounded transition border-2 border-amber-400 font-bold"
          >
            ENTENDIDO
          </button>
        </div>
      </div>
    </div>
  );
};
