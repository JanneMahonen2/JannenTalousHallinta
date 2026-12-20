export function Lake() {
  const forest = (start: number, end: number, base: number, scale: number) =>
    Array.from({ length: Math.floor((end - start) / 6) }, (_, index) => {
      const xPos = start + index * 6
      const height = scale * (0.6 + 0.38 * Math.sin(index * 37) + 0.26 * Math.sin(index * 17))
      return (
        <use
          href="#spruce"
          key={index}
          transform={'translate(' + xPos + ' ' + (base + 9 * Math.sin(xPos / 31)) + ') scale(' + height + ')'}
        />
      )
    })
  return (
    <svg className="lake" viewBox="0 0 640 320" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" x2="0.8" y1="0" y2="0.7">
          <stop stopColor="#0a685e" />
          <stop offset=".6" stopColor="#42b6a3" />
          <stop offset="1" stopColor="#b3e4bf" />
        </linearGradient>
        <linearGradient id="water" x2="0" y2="1">
          <stop stopColor="#69c8af" />
          <stop offset="1" stopColor="#087972" />
        </linearGradient>
        <linearGradient id="shade">
          <stop stopColor="#084f48" />
          <stop offset=".38" stopColor="#085b53" stopOpacity=".96" />
          <stop offset=".79" stopColor="#075b54" stopOpacity="0" />
        </linearGradient>
        <path
          id="spruce"
          d="M0 0L-10 0 -5 -8 -9 -7 -4 -16 -7 -15 -3 -23 -5 -22 0 -35 5 -22 3 -23 7 -15 4 -16 9 -7 5 -8 10 0Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0H640V320H0Z" />
      <circle cx="505" cy="99" r="52" fill="#eaffc6" opacity=".15" />
      <circle cx="505" cy="99" r="38" fill="#fff3bc" />
      <path
        fill="#79bda2"
        d="M220 118L312 87 351 113 379 107 411 121 454 104 506 131 530 125 592 92 640 111V211H220Z"
      />
      <path fill="#48a795" d="M145 99Q252 68 331 127T460 149L513 143Q555 126 640 109V211H150Z" />
      <path fill="#288f82" d="M180 110Q280 92 362 157L430 176 573 183 640 145V221H180Z" />
      <path fill="#147668" d="M315 186Q416 191 497 171T640 128V215H315Z" />
      <g fill="#0c635a">
        {forest(521, 657, 174, 0.85)}
        <path d="M391 200Q475 193 536 163L640 150V218H391Z" />
      </g>
      <path fill="url(#water)" d="M0 196H640V320H0Z" />
      {Array.from({ length: 35 }, (_, index) => (
        <rect
          key={index}
          x={482 + Math.sin(index * 18) * 22}
          y={198 + index * 2.7}
          width={22 + Math.cos(index * 22) * 20}
          height="1.5"
          rx="1"
          fill="#f3f6b2"
          opacity={0.75 - index / 48}
        />
      ))}
      <path fill="#125f56" d="M60 155Q240 125 349 182L451 209H0Z" />
      <g fill="#074f49">
        {forest(245, 399, 205, 0.88)}
        <path d="M125 196L369 198 436 212H125Z" />
      </g>
      <g stroke="#0a5951" strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M414 64q6 -1 10 5 1 -6 8 -8M438 48q4 0 7 3 2 -5 7 -5M396 78q4 -2 8 2 2 -4 5 -4" />
      </g>
      <path fill="#e0fff0" d="M458 231L481 232 481 201Z" />
      <path fill="#fff4c9" d="M484 212L495 232H484Z" />
      <path fill="#084e4d" d="M455 234H498L492 240H462Z" />
      <path fill="#0b615c" opacity=".55" d="M459 244h36l-11 3h-21ZM470 251h15l-9 2Z" />
      <g fill="#075048">
        {forest(555, 659, 249, 1.8)}
        <path d="M507 265L561 237 625 223 640 202V320H450Z" />
      </g>
      <g fill="#043f3c">
        <use href="#spruce" transform="translate(618 245) scale(4.5)" />
        <use href="#spruce" transform="translate(577 260) scale(2.6)" />
        {forest(363, 650, 319, 1.2)}
        <path d="M300 320Q444 295 558 257L640 227V320Z" />
      </g>
      <path fill="url(#shade)" d="M0 0H640V320H0Z" />
    </svg>
  )
}
