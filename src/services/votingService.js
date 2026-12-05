import { storageService } from './storageService';

// Rota de API: relativa na produção (mesmo domínio) ou absoluta no ambiente local
const getApiUrl = () => {
  if (typeof window === 'undefined') return '/api/voting';
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.')) {
    return 'https://portal-maratona-adcsbc-2027.vercel.app/api/voting';
  }
  return '/api/voting';
};

export const votingService = {
  getDeviceId: () => storageService.getDeviceId(),

  // Busca status global de abertura da votação (e cédulas apenas se Admin)
  fetchVotingState: async (includeResults = false) => {
    try {
      const deviceId = votingService.getDeviceId();
      const query = `deviceId=${encodeURIComponent(deviceId)}${includeResults ? '&includeResults=1' : ''}`;
      const res = await fetch(`${getApiUrl()}?${query}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      });

      if (!res.ok) {
        console.warn('API /api/voting retornou status:', res.status);
        return null;
      }

      const data = await res.json();
      if (!data.success) return null;

      return {
        isVotingEnabled: Boolean(data.isVotingEnabled),
        ballots: Array.isArray(data.ballots) ? data.ballots : null,
        userVote: data.userVote || null,
        totalBallots: typeof data.totalBallots === 'number' ? data.totalBallots : 0
      };
    } catch (err) {
      console.warn('Erro ao buscar estado da votação na nuvem:', err);
      return null;
    }
  },

  // Abre ou fecha a votação globalmente para todos os atletas (Ação Admin)
  setVotingEnabled: async (enabled) => {
    try {
      const deviceId = votingService.getDeviceId();
      const res = await fetch(getApiUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          action: 'set_voting_enabled',
          enabled: Boolean(enabled),
          deviceId
        })
      });

      if (!res.ok) {
        return { success: false };
      }

      const data = await res.json();
      return {
        success: Boolean(data.success),
        isVotingEnabled: Boolean(data.isVotingEnabled),
        ballots: Array.isArray(data.ballots) ? data.ballots : [],
        userVote: data.userVote || null
      };
    } catch (err) {
      console.warn('Erro ao atualizar status da votação na nuvem:', err);
      return { success: false, error: err.message };
    }
  },

  // Envia ou atualiza o voto anônimo do atleta na nuvem
  submitVote: async ({ first, second, third }, includeResults = false) => {
    try {
      const deviceId = votingService.getDeviceId();
      const res = await fetch(getApiUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          action: 'submit_vote',
          deviceId,
          first,
          second: second || null,
          third: third || null,
          includeResults: Boolean(includeResults)
        })
      });

      if (!res.ok) {
        return { success: false };
      }

      const data = await res.json();
      if (data.blocked) {
        return {
          success: false,
          blocked: true,
          reason: data.reason || 'VOTING_CLOSED',
          isVotingEnabled: Boolean(data.isVotingEnabled),
          ballots: Array.isArray(data.ballots) ? data.ballots : null,
          userVote: data.userVote || null
        };
      }

      return {
        success: Boolean(data.success),
        isVotingEnabled: Boolean(data.isVotingEnabled),
        ballots: Array.isArray(data.ballots) ? data.ballots : null,
        userVote: data.userVote || null
      };
    } catch (err) {
      console.warn('Erro ao enviar voto para a nuvem:', err);
      return { success: false, error: err.message };
    }
  },

  // Zera todas as cédulas de votação na nuvem (Ação Admin)
  resetAllVotes: async () => {
    try {
      const deviceId = votingService.getDeviceId();
      const res = await fetch(getApiUrl(), {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ deviceId })
      });

      if (!res.ok) {
        return { success: false };
      }

      const data = await res.json();
      return {
        success: Boolean(data.success),
        isVotingEnabled: Boolean(data.isVotingEnabled),
        ballots: Array.isArray(data.ballots) ? data.ballots : [],
        userVote: data.userVote || null
      };
    } catch (err) {
      console.warn('Erro ao zerar votos na nuvem:', err);
      return { success: false, error: err.message };
    }
  }
};
