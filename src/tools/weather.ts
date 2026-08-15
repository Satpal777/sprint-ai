import { z } from 'zod';
import { ITool } from '../sdk/sdk.model.js';

export interface OpenWeatherResponse {
    name: string;
    main: {
        temp: number;
        feels_like: number;
        humidity: number;
        pressure: number;
    };
    weather: Array<{
        main: string;
        description: string;
    }>;
    wind: {
        speed: number;
    };
    sys?: {
        country: string;
    };
}

export function createWeatherTool(apiKey?: string): ITool {
    return {
        name: 'get_weather',
        description: 'Gets live current weather report for a city using OpenWeather API. Input format: { "city": "London" }',
        schema: z.object({
            city: z.string().min(1).describe('Name of the city (e.g. London, Tokyo, New York)'),
        }),
        executor: async (input: { city: string }) => {
            const key = apiKey || process.env.OPENWEATHER_API_KEY;

            if (!key) {
                console.log('OPENWEATHER_API_KEY not set. Returning mock data.');
                return {
                    city: input.city,
                    temp: '29°C',
                    condition: 'Sunny',
                    note: 'Using mock data. Set OPENWEATHER_API_KEY in .env for live OpenWeather data.',
                };
            }

            const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(input.city)}&appid=${key}&units=metric`;

            try {
                const response = await fetch(url);
                if (!response.ok) {
                    const errorText = await response.text();
                    return {
                        error: `OpenWeather API error (${response.status}): ${response.statusText}`,
                        details: errorText,
                    };
                }

                const data = (await response.json()) as OpenWeatherResponse;
                return {
                    city: data.name,
                    country: data.sys?.country,
                    temperature: `${Math.round(data.main.temp)}°C`,
                    feelsLike: `${Math.round(data.main.feels_like)}°C`,
                    condition: data.weather[0]?.description || data.weather[0]?.main,
                    humidity: `${data.main.humidity}%`,
                    windSpeed: `${data.wind.speed} m/s`,
                };
            } catch (err: any) {
                return {
                    error: `Failed to fetch weather data: ${err.message}`,
                };
            }
        },
    };
}
