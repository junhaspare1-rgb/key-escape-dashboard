import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date');
  const zizumNum = searchParams.get('zizumNum');
  const themeNum = searchParams.get('themeNum');

  if (!date || !zizumNum || !themeNum) {
    return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
  }

  try {
    const params = new URLSearchParams();
    params.append('t', 'get_theme_time');
    params.append('date', date);
    params.append('zizumNum', zizumNum);
    params.append('themeNum', themeNum);
    params.append('endDay', '0');

    const res = await fetch('https://www.keyescape.com/controller/run_proc.php', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36',
        'Referer': 'https://www.keyescape.com/reservation.php',
        'Accept': 'application/json, text/javascript, */*; q=0.01'
      },
      body: params.toString(),
      cache: 'no-store'
    });

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching data from KeyEscape API:', error);
    return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
  }
}
