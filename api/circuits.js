// Vercel Serverless Function: Persistência e Sincronização Global dos Circuitos (Admin x Atletas)
const NEON_ENDPOINT = 'https://ep-nameless-boat-b5mxlwli-pooler.c-7.us-east-2.aws.neon.tech/sql';
const NEON_CONNECTION = 'postgresql://neondb_owner:npg_sq9Mwb4LulKN@ep-nameless-boat-b5mxlwli-pooler.c-7.us-east-2.aws.neon.tech/neondb?sslmode=require';

async function executeSql(sql, params = []) {
  const res = await fetch(NEON_ENDPOINT, {
    method: 'POST',
    headers: {
      'Neon-Connection-String': NEON_CONNECTION,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query: sql, params })
  });
  return res.json();
}

export default async function handler(req, res) {
  // CORS aberto para compatibilidade com qualquer dispositivo (iOS Safari, Android, Chrome)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    // 1. GET: Retorna a lista atual de circuitos gravados na nuvem
    if (req.method === 'GET') {
      const result = await executeSql(
        'SELECT id, circuit_order, data, updated_at FROM public.maratona_circuits_2027 ORDER BY circuit_order ASC, updated_at DESC;'
      );
      const rows = result?.rows || [];

      if (rows.length === 0) {
        return res.status(200).json({
          success: true,
          empty: true,
          circuits: []
        });
      }

      const circuits = rows.map((r, index) => {
        const item = typeof r.data === 'string' ? JSON.parse(r.data) : (r.data || {});
        return {
          ...item,
          id: r.id || item.id,
          order: r.circuit_order !== undefined && r.circuit_order !== null ? r.circuit_order : index + 1
        };
      });

      return res.status(200).json({
        success: true,
        empty: false,
        circuits,
        total: circuits.length
      });
    }

    // 2. POST: Salva um circuito individual ou a lista inteira (reordenação / lote)
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const { circuit, circuits, replaceAll } = body;

      // Caso A: Salvar lista inteira (reordenação ou seed inicial do Admin)
      if (Array.isArray(circuits)) {
        if (replaceAll) {
          // Mantém apenas os circuitos presentes na lista
          const validIds = circuits.map(c => c.id).filter(Boolean);
          if (validIds.length > 0) {
            const placeholders = validIds.map((_, i) => `$${i + 1}`).join(', ');
            await executeSql(
              `DELETE FROM public.maratona_circuits_2027 WHERE id NOT IN (${placeholders});`,
              validIds
            );
          }
        }

        for (let i = 0; i < circuits.length; i++) {
          const item = circuits[i];
          const id = item.id || `circuit_${Date.now()}_${i}`;
          const order = item.order !== undefined ? item.order : i + 1;
          const cleanItem = { ...item, id, order };

          const sql = `
            INSERT INTO public.maratona_circuits_2027 (id, circuit_order, data, updated_at)
            VALUES ($1, $2, $3::jsonb, now())
            ON CONFLICT (id) DO UPDATE SET
              circuit_order = EXCLUDED.circuit_order,
              data = EXCLUDED.data,
              updated_at = now();
          `;
          await executeSql(sql, [id, order, JSON.stringify(cleanItem)]);
        }
      } 
      // Caso B: Salvar ou editar um circuito individual
      else if (circuit && circuit.name) {
        const id = circuit.id || (
          circuit.name.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 30) + '-' + Date.now().toString(36)
        );
        const order = circuit.order !== undefined ? circuit.order : 99;
        const cleanCircuit = { ...circuit, id, order };

        const sql = `
          INSERT INTO public.maratona_circuits_2027 (id, circuit_order, data, updated_at)
          VALUES ($1, $2, $3::jsonb, now())
          ON CONFLICT (id) DO UPDATE SET
            circuit_order = EXCLUDED.circuit_order,
            data = EXCLUDED.data,
            updated_at = now();
        `;
        await executeSql(sql, [id, order, JSON.stringify(cleanCircuit)]);
      } else {
        return res.status(400).json({ success: false, error: 'Dados de circuito inválidos' });
      }

      // Retorna a lista atualizada após persistência
      const refreshed = await executeSql(
        'SELECT id, circuit_order, data, updated_at FROM public.maratona_circuits_2027 ORDER BY circuit_order ASC, updated_at DESC;'
      );
      const rows = refreshed?.rows || [];
      const updatedCircuits = rows.map((r, index) => {
        const item = typeof r.data === 'string' ? JSON.parse(r.data) : (r.data || {});
        return {
          ...item,
          id: r.id || item.id,
          order: r.circuit_order !== undefined && r.circuit_order !== null ? r.circuit_order : index + 1
        };
      });

      return res.status(200).json({
        success: true,
        circuits: updatedCircuits,
        total: updatedCircuits.length
      });
    }

    // 3. DELETE: Exclui um circuito
    if (req.method === 'DELETE') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const id = body.id || req.query.id;

      if (!id) {
        return res.status(400).json({ success: false, error: 'ID do circuito não informado' });
      }

      await executeSql('DELETE FROM public.maratona_circuits_2027 WHERE id = $1;', [id]);

      // Retorna a lista atualizada
      const refreshed = await executeSql(
        'SELECT id, circuit_order, data, updated_at FROM public.maratona_circuits_2027 ORDER BY circuit_order ASC, updated_at DESC;'
      );
      const rows = refreshed?.rows || [];
      const updatedCircuits = rows.map((r, index) => {
        const item = typeof r.data === 'string' ? JSON.parse(r.data) : (r.data || {});
        return {
          ...item,
          id: r.id || item.id,
          order: r.circuit_order !== undefined && r.circuit_order !== null ? r.circuit_order : index + 1
        };
      });

      return res.status(200).json({
        success: true,
        circuits: updatedCircuits,
        total: updatedCircuits.length
      });
    }

    return res.status(405).json({ error: 'Método não permitido' });
  } catch (error) {
    console.error('Erro na API /api/circuits:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
}
