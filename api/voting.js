// Vercel Serverless Function: Sincronização Global de Abertura da Votação e Cédulas Secretas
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
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || `Neon HTTP ${res.status}`);
  }
  return data;
}

async function fetchVotingSnapshot(deviceId = '', includeResults = false) {
  if (!includeResults) {
    const [settingRes, userBallotRes] = await Promise.all([
      executeSql("SELECT value FROM public.maratona_settings_2027 WHERE key = 'voting_enabled' LIMIT 1;"),
      deviceId
        ? executeSql(
            'SELECT first_choice, second_choice, third_choice, updated_at FROM public.maratona_ballots_2027 WHERE device_id = $1 LIMIT 1;',
            [deviceId]
          )
        : Promise.resolve({ rows: [] })
    ]);

    const rawSetting = settingRes?.rows?.[0]?.value;
    const isVotingEnabled = rawSetting === true || rawSetting === 'true';
    const userRow = userBallotRes?.rows?.[0];

    const userVote = userRow
      ? {
          hasVoted: true,
          first: userRow.first_choice,
          second: userRow.second_choice || null,
          third: userRow.third_choice || null,
          votedAt: userRow.updated_at
        }
      : null;

    return {
      isVotingEnabled,
      userVote
    };
  }

  const [settingRes, ballotsRes] = await Promise.all([
    executeSql("SELECT value FROM public.maratona_settings_2027 WHERE key = 'voting_enabled' LIMIT 1;"),
    executeSql('SELECT device_id, first_choice, second_choice, third_choice, updated_at FROM public.maratona_ballots_2027;')
  ]);

  const rawSetting = settingRes?.rows?.[0]?.value;
  const isVotingEnabled = rawSetting === true || rawSetting === 'true';

  const rows = ballotsRes?.rows || [];
  let userVote = null;

  const ballots = rows.map((r) => {
    const ballot = {
      deviceId: r.device_id,
      first: r.first_choice,
      second: r.second_choice || null,
      third: r.third_choice || null,
      updatedAt: r.updated_at
    };
    if (deviceId && r.device_id === deviceId) {
      userVote = {
        hasVoted: true,
        first: ballot.first,
        second: ballot.second,
        third: ballot.third,
        votedAt: ballot.updatedAt
      };
    }
    return ballot;
  });

  return {
    isVotingEnabled,
    ballots,
    userVote,
    totalBallots: ballots.length
  };
}

export default async function handler(req, res) {
  // CORS aberto para acesso universal em desktop e celulares (iOS Safari / Android)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    // 1. GET: Retorna status global da votação (e cédulas consolidadas apenas para Admin)
    if (req.method === 'GET') {
      const deviceId = typeof req.query?.deviceId === 'string' ? req.query.deviceId : '';
      const includeResults = req.query?.includeResults === '1';
      const snapshot = await fetchVotingSnapshot(deviceId, includeResults);
      return res.status(200).json({
        success: true,
        ...snapshot
      });
    }

    // 2. POST: Alternar abertura da votação (Admin) ou enviar voto anônimo (Atleta)
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const { action, deviceId = '' } = body;

      if (action === 'set_voting_enabled') {
        const nextEnabled = Boolean(body.enabled);
        await executeSql(
          `INSERT INTO public.maratona_settings_2027 (key, value, updated_at)
           VALUES ('voting_enabled', $1::jsonb, now())
           ON CONFLICT (key) DO UPDATE SET
             value = EXCLUDED.value,
             updated_at = now();`,
          [JSON.stringify(nextEnabled)]
        );

        const snapshot = await fetchVotingSnapshot(deviceId, true);
        return res.status(200).json({
          success: true,
          ...snapshot
        });
      }

      if (action === 'submit_vote') {
        const { first, second = null, third = null, includeResults = false } = body;

        if (!deviceId || !first) {
          return res.status(400).json({ success: false, error: 'Parâmetros de voto incompletos' });
        }

        if (
          first === second ||
          first === third ||
          (second && third && second === third)
        ) {
          return res.status(400).json({ success: false, error: 'Escolhas do pódio devem ser distintas' });
        }

        // Valida no servidor se a votação está aberta pela comissão técnica
        const settingRes = await executeSql(
          "SELECT value FROM public.maratona_settings_2027 WHERE key = 'voting_enabled' LIMIT 1;"
        );
        const rawSetting = settingRes?.rows?.[0]?.value;
        const isOpen = rawSetting === true || rawSetting === 'true';

        if (!isOpen) {
          const snapshot = await fetchVotingSnapshot(deviceId, Boolean(includeResults));
          return res.status(200).json({
            success: false,
            blocked: true,
            reason: 'VOTING_CLOSED',
            ...snapshot
          });
        }

        await executeSql(
          `INSERT INTO public.maratona_ballots_2027 (device_id, first_choice, second_choice, third_choice, updated_at)
           VALUES ($1, $2, $3, $4, now())
           ON CONFLICT (device_id) DO UPDATE SET
             first_choice = EXCLUDED.first_choice,
             second_choice = EXCLUDED.second_choice,
             third_choice = EXCLUDED.third_choice,
             updated_at = now();`,
          [deviceId, first, second || null, third || null]
        );

        const snapshot = await fetchVotingSnapshot(deviceId, Boolean(includeResults));
        return res.status(200).json({
          success: true,
          ...snapshot
        });
      }

      return res.status(400).json({ success: false, error: 'Ação não reconhecida' });
    }

    // 3. DELETE: Zera todas as cédulas de votação (Ação exclusiva do Admin)
    if (req.method === 'DELETE') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const deviceId = body.deviceId || req.query?.deviceId || '';
      await executeSql('DELETE FROM public.maratona_ballots_2027;');
      const snapshot = await fetchVotingSnapshot(deviceId, true);
      return res.status(200).json({
        success: true,
        ...snapshot
      });
    }

    return res.status(405).json({ error: 'Método não permitido' });
  } catch (error) {
    console.error('Erro na API /api/voting:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
}
