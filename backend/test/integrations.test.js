const { getForecast, createWeatherService, packingRules } = require('../src/services/weatherService');
const { fetchRate } = require('../src/services/exchangeRateService');
const { sendAccountMail } = require('../src/services/mailService');

afterEach(() => jest.restoreAllMocks());

test('validates the forecast, reuses the cantonal cache and returns the previous forecast when offline', async () => {
  const clock = jest.spyOn(Date, 'now');
  const now = clock();
  clock.mockReturnValue(now);
  const request = jest.spyOn(global, 'fetch').mockResolvedValue(Response.json({ daily: {
    time: ['2026-12-01'], weather_code: [80], temperature_2m_max: [30],
    temperature_2m_min: [15], precipitation_probability_max: [80],
  } }));
  const database = { query: jest.fn(async (sql) => sql.includes('select c.name')
    ? { rows: [{ name: 'San José', province_slug: 'san-jose', latitude: 9.9, longitude: -84 }] } : { rows: [] }) };
  const service = createWeatherService(database);
  const forecast = await service.forCanton(101, 1);
  expect(forecast.days[0]).toMatchObject({ code: 80, rainProbability: 80 });
  expect(packingRules(forecast.days)).toHaveLength(3);
  expect(new URL(request.mock.calls[0][0]).searchParams.get('latitude')).toBe('9.9');
  await service.forCanton(101, 5);
  expect(request).toHaveBeenCalledTimes(1);
  clock.mockReturnValue(now + 31 * 60000);
  request.mockRejectedValue(new Error('offline'));
  expect(await service.forCanton(101, 1)).toEqual({ ...forecast, stale: true });
  await expect(getForecast(9.9, -84, 17)).rejects.toThrow(RangeError);
});

test('rejects malformed Hacienda values and HTTP errors', async () => {
  const request = jest.spyOn(global, 'fetch').mockResolvedValueOnce(Response.json({
    compra: { fecha: '2025-01-02', valor: 'incorrecto' }, venta: { fecha: '2025-01-02', valor: 400 },
  })).mockResolvedValueOnce(new Response(null, { status: 503 }));
  await expect(fetchRate()).rejects.toThrow('Respuesta inválida');
  await expect(fetchRate()).rejects.toMatchObject({ upstreamStatus: 503 });
  expect(request).toHaveBeenCalledTimes(2);
});

test('uses SMTP STARTTLS and adds text and HTML without logging the recipient', async () => {
  const old = process.env;
  process.env = { ...old, BREVO_SMTP_USER: 'smtp@example.invalid', BREVO_SMTP_KEY: 'test-only', MAIL_FROM: 'from@example.invalid', NODE_ENV: 'test' };
  try {
    const sendMail = jest.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(Object.assign(new Error('denied'), { responseCode: 535 }));
    const createTransport = jest.fn(() => ({ sendMail }));
    const database = { query: jest.fn().mockResolvedValue({}) };
    expect(await sendAccountMail(database, 'private@example.invalid', 'verify', 'https://rutea.example/#token', createTransport)).toBe(true);
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ secure: false, requireTLS: true }));
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ from: 'from@example.invalid', html: expect.any(String), text: expect.stringContaining('24 horas') }));
    expect(await sendAccountMail(database, 'private@example.invalid', 'reset', 'https://rutea.example/#reset', createTransport)).toBe(false);
    expect(database.query.mock.calls.at(-1)[1]).toEqual(['Brevo', 'smtp/send', '535', expect.any(Number)]);
  } finally { process.env = old; }
});
