const MODEL = 'onnx-community/all-MiniLM-L6-v2-ONNX';
let extractorPromise;

async function createExtractor() {
  const transformers = await import('@huggingface/transformers');
  transformers.env.allowRemoteModels = true;
  transformers.env.allowLocalModels = true;
  return transformers.pipeline('feature-extraction', MODEL, { dtype: 'q4' });
}

function lexicalScore(query, text) {
  const norm = (value) => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const terms = norm(query).match(/[a-z0-9]{3,}/g) ?? [];
  const content = norm(text);
  return terms.reduce((score, term) => score + (content.includes(term) ? 1 : 0), 0);
}

function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || !a.length) return 0;
  let dot = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magnitudeA += a[i] ** 2;
    magnitudeB += b[i] ** 2;
  }
  return magnitudeA && magnitudeB ? dot / Math.sqrt(magnitudeA * magnitudeB) : 0;
}

function createSemanticCatalogService(database) {
  async function embedMany(texts) {
    extractorPromise ??= createExtractor();
    const extractor = await extractorPromise;
    const vectors = [];
    for (let offset = 0; offset < texts.length; offset += 16) {
      const batch = texts.slice(offset, offset + 16).map((text) => String(text).slice(0, 1800));
      const result = await extractor(batch, { pooling: 'mean', normalize: true });
      const vectorSize = result.dims.at(-1);
      for (let index = 0; index < batch.length; index++) {
        vectors.push(Array.from(result.data.slice(index * vectorSize, (index + 1) * vectorSize), Number));
      }
    }
    return vectors;
  }

  async function embed(text) { return (await embedMany([text]))[0]; }

  async function indexDocuments(documents) {
    if (!documents.length) return 0;
    const keys = documents.map(({ key }) => key);
    const { rows } = await database.query(
      'select document_key, content from rutea.catalog_embeddings where document_key = any($1::text[])', [keys],
    );
    const existing = new Map(rows.map((row) => [row.document_key, row.content]));
    const missing = documents.filter((document) => existing.get(document.key) !== document.content);
    for (let offset = 0; offset < missing.length; offset += 16) {
      const batch = missing.slice(offset, offset + 16);
      const vectors = await embedMany(batch.map(({ content }) => content));
      for (let index = 0; index < batch.length; index++) {
        const document = batch[index];
        await database.query(`
          insert into rutea.catalog_embeddings (document_key, document_type, content, embedding, updated_at)
          values ($1, $2, $3, $4::jsonb, now())
          on conflict (document_key) do update set document_type = excluded.document_type,
            content = excluded.content, embedding = excluded.embedding, updated_at = now()
        `, [document.key, document.type, document.content, JSON.stringify(vectors[index])]);
      }
    }
    return missing.length;
  }

  async function rankDocuments(query, documents, limit = 5) {
    if (!documents.length) return [];
    try {
      const keys = documents.map((document) => document.key);
      await indexDocuments(documents);
      const queryVector = await embed(query);
      const { rows } = await database.query(
        'select document_key, embedding from rutea.catalog_embeddings where document_key = any($1::text[])', [keys],
      );
      const vectors = new Map(rows.map((row) => [row.document_key,
        Array.isArray(row.embedding) ? row.embedding : JSON.parse(row.embedding)]));
      return documents.map((document) => ({ ...document, score: cosine(queryVector, vectors.get(document.key)) }))
        .sort((a, b) => b.score - a.score).slice(0, limit);
    } catch {
      return documents.map((document) => ({ ...document, score: lexicalScore(query, document.content) }))
        .sort((a, b) => b.score - a.score).slice(0, limit);
    }
  }

  return { rankDocuments, embed, indexDocuments };
}

module.exports = { MODEL, cosine, createSemanticCatalogService };
