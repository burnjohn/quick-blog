import React from 'react'
import AdminTable, { AdminTableRow } from '../../shared/AdminTable'
import { Badge } from '../../../ui'
import { formatRelativeTime } from '../../../../utils/formatters'
import { formatEventTime } from '../helpers'

const COLUMNS = [
  { label: 'Name' },
  { label: 'Role', className: 'max-sm:hidden' },
  { label: 'Logins' },
  { label: 'Created', className: 'max-md:hidden' },
  { label: 'Published', className: 'max-md:hidden' },
  { label: 'Moderation', className: 'max-md:hidden' },
  { label: 'Last active' }
]

const NUMBER_CELL = 'px-4 py-4 font-mono tabular-nums'

// Per-account activity for the month.
function UserActivityTable({ users = [] }) {
  return (
    <AdminTable columns={COLUMNS} isEmpty={users.length === 0} emptyMessage='No accounts found'>
      {users.map((user, index) => (
        <AdminTableRow key={user._id} index={index}>
          <td className='px-4 py-4'>
            <p className='font-serif text-base font-semibold'>{user.name}</p>
            <p className='font-mono text-[11px] text-ink-muted'>{user.email}</p>
          </td>
          <td className='px-4 py-4 max-sm:hidden'>
            <Badge variant={user.role === 'admin' ? 'info' : 'secondary'}>{user.role}</Badge>
          </td>
          <td className={NUMBER_CELL}>{user.logins}</td>
          <td className={`${NUMBER_CELL} max-md:hidden`}>{user.postsCreated}</td>
          <td className={`${NUMBER_CELL} max-md:hidden`}>{user.postsPublished}</td>
          <td className={`${NUMBER_CELL} max-md:hidden`}>{user.moderationActions}</td>
          <td className='px-4 py-4 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted'>
            {user.lastActiveAt
              ? <time dateTime={user.lastActiveAt} title={formatEventTime(user.lastActiveAt)}>{formatRelativeTime(user.lastActiveAt)}</time>
              : '—'}
          </td>
        </AdminTableRow>
      ))}
    </AdminTable>
  )
}

export default UserActivityTable
