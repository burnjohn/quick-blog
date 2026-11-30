import React from 'react'
import { motion } from 'motion/react' // eslint-disable-line no-unused-vars
import { revealOnScroll } from '../../shared/motion'

// Numbered editorial section: the number comes from the parent's `section-counter`.
function AnalyticsSection({ id, kicker, title, note, index = 0, children }) {
  return (
    <motion.section aria-labelledby={id} {...revealOnScroll(index)} className='mt-14'>
      <div className='mb-5'>
        <p className='section-no font-mono text-[11px] uppercase tracking-[0.18em] text-ink'>{kicker}</p>
        <h2 id={id} className='mt-1 font-serif text-3xl font-semibold tracking-tight text-ink'>{title}</h2>
        {note && <p className='mt-2 max-w-2xl font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted'>{note}</p>}
      </div>
      {children}
    </motion.section>
  )
}

export default AnalyticsSection
