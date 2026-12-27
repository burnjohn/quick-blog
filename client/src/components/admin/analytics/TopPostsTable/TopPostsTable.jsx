import React from 'react'
import { Link } from 'react-router-dom'
import AdminTable, { AdminTableRow } from '../../shared/AdminTable'
import { getBlogDetailPath } from '../../../../constants/routes'
import { MESSAGES } from '../../../../constants/messages'
import { pad2 } from '../../shared/editorial'

const COLUMNS = [
  { label: '#', className: 'w-14' },
  { label: 'Title' },
  { label: 'Category', className: 'max-sm:hidden' },
  { label: 'Author', className: 'max-md:hidden' },
  { label: 'Views' },
  { label: 'Comments' }
]

const NUMBER_CELL = 'px-4 py-4 font-mono tabular-nums'

// Most viewed stories of the month; titles link to the public article.
function TopPostsTable({ posts = [] }) {
  return (
    <AdminTable columns={COLUMNS} isEmpty={posts.length === 0} emptyMessage={MESSAGES.ANALYTICS_EMPTY_TOP_POSTS}>
      {posts.map((post, index) => (
        <AdminTableRow key={post._id} index={index}>
          <td className='px-4 py-4 font-mono text-ink-muted tabular-nums'>{pad2(index + 1)}</td>
          <td className='px-4 py-4 font-serif text-base font-semibold'>
            <Link to={getBlogDetailPath(post._id)} className='underline decoration-signal decoration-[3px] underline-offset-4 hover:bg-signal'>
              {post.title}
            </Link>
          </td>
          <td className='px-4 py-4 max-sm:hidden'>{post.category}</td>
          <td className='px-4 py-4 max-md:hidden'>{post.authorName}</td>
          <td className={NUMBER_CELL}>{post.views}</td>
          <td className={NUMBER_CELL}>{post.comments}</td>
        </AdminTableRow>
      ))}
    </AdminTable>
  )
}

export default TopPostsTable
