// Step 1 of Join: choose Full or Social. Price, end date and perks come before any personal details.
import { motion } from 'framer-motion';
import { SITE, MEMBERSHIP_TIERS } from '../../data/site';
import { ArrowRightIcon } from '../icons';
import StepForm from './StepForm';

export default function MembershipStep({ membership, onChoose, error, helpRow, onSubmit, onShown }) {
  return (
    <StepForm step={1} title="Choose a membership" onSubmit={onSubmit} onShown={onShown}>
      <div className="mem-grid" role="radiogroup" aria-label="Membership type">
        {MEMBERSHIP_TIERS.map(tier => (
          <motion.label
            key={tier.id}
            className={`mem-card ${membership === tier.id ? 'chosen' : ''}`}
            whileHover={{ y: -2 }}
          >
            <input
              type="radio"
              name="mem"
              value={tier.id}
              checked={membership === tier.id}
              onChange={() => onChoose(tier.id)}
            />
            <div className={`mem-badge badge-${tier.id}`}>{tier.badge}</div>
            <div className="mem-price">
              {tier.pricePrefix && <sup>{tier.pricePrefix}</sup>}
              {tier.price}
            </div>
            <div className="mem-term">{tier.term}</div>
            <ul className="mem-perks">
              {tier.perks.map(perk => <li key={perk}>{perk}</li>)}
            </ul>
          </motion.label>
        ))}
      </div>
      {error && <div className="fg-err" id="err-mem" role="alert" tabIndex={-1}>{error}</div>}
      <p className="form-note">
        Changed your mind after paying? Email {SITE.email} within 14 days and we'll refund the ${SITE.fullPrice}, as long as you haven't been to a members-only event yet.
      </p>
      <div className="form-nav">
        <motion.button className="btn-next" type="submit" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
          Continue <ArrowRightIcon />
        </motion.button>
      </div>
      {helpRow}
    </StepForm>
  );
}
