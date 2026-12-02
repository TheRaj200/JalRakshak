<script lang="ts">
  export let name = 'drop';
  export let size = 20;
  const paths: Record<string, string> = {
    drop: 'M12 3C9 8 5 12 5 16a7 7 0 0 0 14 0c0-4-4-8-7-13Z M8 16a4 4 0 0 0 4 4',
    grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    calendar: 'M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2Z M7 3v5 M17 3v5 M3 11h18 M7 15h3 M14 15h3',
    report: 'M5 3h14v18H5z M9 7h6 M9 11h6 M9 15h3',
    plus: 'M12 5v14 M5 12h14',
    pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 6v6l4 2',
    check: 'm5 12 4 4L19 6',
    circleCheck: 'M21 11v1a9 9 0 1 1-5-8 M9 11l3 3L22 4',
    tool: 'm14 6 4 4 3-3a7 7 0 0 1-9 9L5 23l-4-4 7-7a7 7 0 0 1 9-9Z',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 11v6 M12 7v.2',
    close: 'm6 6 12 12 M6 18 18 6',
    refresh: 'M20 7v5h-5 M4 17v-5h5 M6 6a8 8 0 0 1 13 2 M18 18A8 8 0 0 1 5 16',
    user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 8 0 0 1 16 0v2',
    shield: 'M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6Z m-5 10 3 3 7-7',
    logout: 'M9 4H3v16h6 M9 12h12 m-4-4 4 4-4 4',
    waves: 'M2 6c3-4 5 4 8 0s5 4 8 0 4 0 4 0 M2 12c3-4 5 4 8 0s5 4 8 0 4 0 4 0 M2 18c3-4 5 4 8 0s5 4 8 0 4 0 4 0',
    chevron: 'm9 5 7 7-7 7',
  };
</script>
<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={paths[name] ?? paths.drop} /></svg>
