// Props that make a card (any non-button element) work as a button, from the keyboard too:
//   <div {...clickable(() => open(photo))}>
export const clickable = onClick => ({
  role: 'button',
  tabIndex: 0,
  onClick,
  onKeyDown: e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onClick();
  },
});
