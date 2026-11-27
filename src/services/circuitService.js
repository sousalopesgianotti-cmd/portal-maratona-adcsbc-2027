// Serviço de Sincronização em Nuvem para Circuitos (PostgreSQL Neon via Serverless API)
const getApiUrl = () => {
  if (typeof window === 'undefined') return '/api/circuits';
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.')) {
    return 'https://portal-maratona-adcsbc-2027.vercel.app/api/circuits';
  }
  return '/api/circuits';
};

export const circuitService = {
  // Busca todos os circuitos na nuvem
  fetchCloudCircuits: async () => {
    try {
      const res = await fetch(getApiUrl(), {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      });
      if (!res.ok) {
        console.warn('API /api/circuits retornou status:', res.status);
        return null;
      }
      const data = await res.json();
      if (!data.success || !Array.isArray(data.circuits)) return null;
      return data.circuits;
    } catch (err) {
      console.warn('Erro ao buscar circuitos da nuvem:', err);
      return null;
    }
  },

  // Salva ou atualiza um circuito individual na nuvem
  saveCircuit: async (circuit) => {
    try {
      const res = await fetch(getApiUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ circuit })
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data.success && Array.isArray(data.circuits) ? data.circuits : null;
    } catch (err) {
      console.warn('Erro ao salvar circuito na nuvem:', err);
      return null;
    }
  },

  // Salva a lista inteira de circuitos (usado para reordenação drag & drop ou batch)
  saveCircuitsList: async (circuits, replaceAll = false) => {
    try {
      const res = await fetch(getApiUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ circuits, replaceAll })
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data.success && Array.isArray(data.circuits) ? data.circuits : null;
    } catch (err) {
      console.warn('Erro ao salvar lista de circuitos na nuvem:', err);
      return null;
    }
  },

  // Remove um circuito na nuvem
  deleteCircuit: async (circuitId) => {
    try {
      const res = await fetch(getApiUrl(), {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ id: circuitId })
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data.success && Array.isArray(data.circuits) ? data.circuits : null;
    } catch (err) {
      console.warn('Erro ao excluir circuito na nuvem:', err);
      return null;
    }
  }
};
