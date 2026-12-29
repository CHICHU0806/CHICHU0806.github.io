import type { APIRoute } from 'astro'
import sharp from 'sharp'

// Reuse the original team mark for the favicon and high-DPI header mask.
export const GET: APIRoute = async () => {
    const logo = await sharp('public/images/千里马头.png').resize({ height: 108 }).png({ palette: true }).toBuffer()
    return new Response(new Uint8Array(logo), { headers: { 'Content-Type': 'image/png' } })
}
