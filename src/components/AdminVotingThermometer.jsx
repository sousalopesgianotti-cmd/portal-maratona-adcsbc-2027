import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Flame,
  Lock,
  RotateCcw,
  Trophy,
  Unlock,
  Users
} from 'lucide-react';
import { storageService } from '../services/storageService';

/**
 * Painel exclusivo do Administrador para acompanhamento em tempo real da votação oficial
 * e reinicialização limpa da urna ("Zerar Votação").
 */
export default function AdminVotingThermometer({
  circuits,
  ballots,
  isVotingEnabled,
  isResettingVotes,
  onResetVotes,
  onOpenAnalytics
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  const { ranked, totalVoters } = useMemo(
    () => storageService.calculateScores(circuits, ballots),
    [circuits, ballots]
  );

  const maxPoints = ranked[0]?.totalPoints || 0;
  const leader = ranked[0];

  return (
    <section
      aria-label="Termômetro da Votação em Tempo Real (Admin)"
      className="bg-gradient-to-br from-darkbg-900 via-darkbg-900 to-darkbg-950 border border-adcorange/40 rounded-2xl px-4 py-3.5 shadow-2xl shadow-adcorange/5"
    >
      {/* Cabeçalho do Termômetro */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 flex-wrap">
          <div className="w-9 h-9 rounded-xl bg-adcorange/20 border border-adcorange/50 flex items-center justify-center text-adcorange flex-shrink-0">
            <Activity className="w-5 h-5" />
          </div>

          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-black font-sport tracking-wide text-white uppercase italic">
                Termômetro da Votação <span className="text-adclime">Oficial</span>
              </h3>

              {/* Selo Pulsante Ao Vivo */}
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500/15 text-rose-300 border border-rose-500/40">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping" />
                Ao Vivo (Admin)
              </span>

              {/* Status da Urna */}
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  isVotingEnabled
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                }`}
              >
                {isVotingEnabled ? (
                  <>
                    <Unlock className="w-3 h-3" />
                    Urna Aberta
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3" />
                    Urna Fechada
                  </>
                )}
              </span>
            </div>

            <p className="text-[11px] text-slate-400">
              Acompanhamento exclusivo da comissão técnica (Método Borda: 1º = 3 pts, 2º = 2 pts, 3º = 1 pt).
            </p>
          </div>
        </div>

        {/* Contador de Atletas e Controles Rápidos */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 bg-darkbg-950 px-3 py-1.5 rounded-xl border border-slate-700/80">
            <Users className="w-4 h-4 text-adclime" />
            <span className="text-xs text-slate-300">
              <strong className="text-white text-sm font-black">{totalVoters}</strong>{' '}
              {totalVoters === 1 ? 'atleta votou' : 'atletas votaram'}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenAnalytics}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-darkbg-800 hover:bg-darkbg-700 text-slate-200 border border-slate-700 transition-all active:scale-95"
            title="Abrir painel completo de Analytics e Exportação"
          >
            <BarChart3 className="w-3.5 h-3.5 text-adcorange" />
            <span>Detalhes</span>
          </button>

          <button
            type="button"
            onClick={onResetVotes}
            disabled={isResettingVotes}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-50 disabled:cursor-not-allowed text-rose-300 border border-rose-500/40 hover:border-rose-400 transition-all active:scale-95"
            title="Zerar todos os votos da Cabine Secreta na nuvem para iniciar votação real"
          >
            <RotateCcw className={`w-3.5 h-3.5 text-rose-400 ${isResettingVotes ? 'animate-spin' : ''}`} />
            <span>{isResettingVotes ? 'Zerando...' : 'Zerar Votação'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white bg-darkbg-950 border border-slate-800 hover:border-slate-600 transition-colors"
            title={isExpanded ? 'Recolher termômetro' : 'Expandir termômetro'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Corpo do Termômetro */}
      {isExpanded && (
        <div className="mt-3.5 pt-3.5 border-t border-slate-800/90 space-y-3">
          {totalVoters === 0 ? (
            <div className="flex items-center justify-between gap-3 bg-darkbg-950/80 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-300">
              <div className="flex items-center gap-2.5">
                <Flame className="w-4 h-4 text-adclime flex-shrink-0" />
                <span>
                  <strong className="text-white">Urna zerada (0 votos).</strong>{' '}
                  {isVotingEnabled
                    ? 'A votação está aberta — os votos dos celulares aparecerão aqui automaticamente.'
                    : 'Clique em "Votação Fechada" no topo para liberar a votação aos atletas.'}
                </span>
              </div>
              <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">0% / 0 pts</span>
            </div>
          ) : (
            leader && leader.totalPoints > 0 && (
              <div className="flex items-center justify-between gap-2 bg-adcorange/10 border border-adcorange/30 rounded-xl px-3.5 py-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <span className="text-slate-300 truncate">
                    Liderando agora:{' '}
                    <strong className="text-white">{leader.circuit.name}</strong>
                  </span>
                </div>
                <span className="text-adclime font-black whitespace-nowrap">
                  {leader.totalPoints} pts ({leader.percentage}%)
                </span>
              </div>
            )
          )}

          {/* Barras Proporcionais do Termômetro */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {ranked.map((item, index) => {
              const barWidth = maxPoints > 0 ? Math.round((item.totalPoints / maxPoints) * 100) : 0;
              const isLeader = index === 0 && item.totalPoints > 0;

              return (
                <div
                  key={item.circuit.id}
                  className={`bg-darkbg-950/90 rounded-xl px-3 py-2.5 border transition-colors ${
                    isLeader ? 'border-adcorange/50' : 'border-slate-800/90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md text-[10px] font-black flex items-center justify-center flex-shrink-0 ${
                          index === 0 && item.totalPoints > 0
                            ? 'bg-amber-400 text-darkbg-950'
                            : index === 1 && item.totalPoints > 0
                            ? 'bg-slate-300 text-darkbg-950'
                            : index === 2 && item.totalPoints > 0
                            ? 'bg-amber-700 text-white'
                            : 'bg-darkbg-800 text-slate-400'
                        }`}
                      >
                        {index + 1}º
                      </span>
                      <span className="text-xs font-bold text-white truncate">
                        {item.circuit.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] flex-shrink-0">
                      <span className="text-slate-400 hidden sm:inline">
                        1º:{item.firstVotes} • 2º:{item.secondVotes} • 3º:{item.thirdVotes}
                      </span>
                      <span className="font-black text-adcorange">
                        {item.totalPoints} pts
                      </span>
                      <span className="text-[10px] font-bold text-adclime w-8 text-right">
                        {item.percentage}%
                      </span>
                    </div>
                  </div>

                  {/* Barra do Termômetro */}
                  <div className="h-2 w-full bg-darkbg-800 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isLeader
                          ? 'bg-gradient-to-r from-adcorange via-amber-400 to-adclime'
                          : 'bg-gradient-to-r from-sky-500 to-adclime'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
