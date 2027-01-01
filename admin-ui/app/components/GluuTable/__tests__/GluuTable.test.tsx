import React from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react'
import GluuTable from '@/components/GluuTable/GluuTable'
import type { ColumnDef } from '@/components/GluuTable/types'
import { ROW_ACTION_KIND } from '@/components/GluuTable/rowActions'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <AppTestWrapper>{children}</AppTestWrapper>
)

type Row = {
  id: string
  name: string
  count: number
}

const columns: ColumnDef<Row>[] = [
  { key: 'name', label: 'Name' },
  { key: 'count', label: 'Count' },
]

const data: Row[] = [
  { id: 'a', name: 'Charlie', count: 3 },
  { id: 'b', name: 'Alpha', count: 1 },
  { id: 'c', name: 'Bravo', count: 2 },
]

const getRows = (): HTMLElement[] =>
  screen
    .getAllByRole('row')
    .filter(
      (row) => within(row).queryAllByRole('cell').length > 0 && !row.getAttribute('aria-hidden'),
    )

const getNameColumnOrder = (): string[] =>
  getRows()
    .map((row) => within(row).queryAllByRole('cell')[0]?.textContent?.trim())
    .filter((v): v is string => !!v)

describe('GluuTable', () => {
  it('renders all rows and column headers', () => {
    render(<GluuTable columns={columns} data={data} />, { wrapper: Wrapper })
    expect(screen.getByText('Name')).toBeInTheDocument()
    expect(screen.getByText('Count')).toBeInTheDocument()
    expect(screen.getByText('Charlie')).toBeInTheDocument()
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Bravo')).toBeInTheDocument()
  })

  it('renders the empty message when there is no data', () => {
    render(<GluuTable columns={columns} data={[]} emptyMessage="Nothing here" />, {
      wrapper: Wrapper,
    })
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })

  it('shows the load error with Try Again instead of the empty message when loading failed', () => {
    const onRetry = jest.fn()
    render(
      <GluuTable
        columns={columns}
        data={[]}
        emptyMessage="Nothing here"
        loadFailed
        onRetry={onRetry}
      />,
      { wrapper: Wrapper },
    )
    expect(screen.queryByText('Nothing here')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'An error occurred while loading data. Please try again.',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('keeps the loaded rows when a later reload fails', () => {
    render(<GluuTable columns={columns} data={data} loadFailed onRetry={jest.fn()} />, {
      wrapper: Wrapper,
    })
    expect(screen.getByText('Charlie')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try Again' })).not.toBeInTheDocument()
  })

  it('toggles a column between ascending and descending and never clears on click', () => {
    render(<GluuTable columns={columns} data={data} />, { wrapper: Wrapper })
    const nameHeader = screen.getByRole('button', { name: /Name/i })

    fireEvent.click(nameHeader)
    expect(getNameColumnOrder()).toEqual(['Alpha', 'Bravo', 'Charlie'])
    expect(nameHeader.closest('th')).toHaveAttribute('aria-sort', 'ascending')

    fireEvent.click(nameHeader)
    expect(getNameColumnOrder()).toEqual(['Charlie', 'Bravo', 'Alpha'])
    expect(nameHeader.closest('th')).toHaveAttribute('aria-sort', 'descending')

    fireEvent.click(nameHeader)
    expect(getNameColumnOrder()).toEqual(['Alpha', 'Bravo', 'Charlie'])
    expect(nameHeader.closest('th')).toHaveAttribute('aria-sort', 'ascending')
  })

  it('keeps a reset button on every sortable column, enabled only on the sorted one', () => {
    render(<GluuTable columns={columns} data={data} />, { wrapper: Wrapper })
    const resetButtons = screen.getAllByRole('button', { name: 'Reset sort' })
    expect(resetButtons).toHaveLength(2)
    resetButtons.forEach((button) => expect(button).toBeDisabled())

    fireEvent.click(screen.getByRole('button', { name: /Count/i }))
    expect(getNameColumnOrder()).toEqual(['Alpha', 'Bravo', 'Charlie'])

    const [nameReset, countReset] = screen.getAllByRole('button', { name: 'Reset sort' })
    expect(nameReset).toBeDisabled()
    expect(countReset).toBeEnabled()

    fireEvent.click(countReset)
    expect(getNameColumnOrder()).toEqual(['Charlie', 'Alpha', 'Bravo'])
    screen
      .getAllByRole('button', { name: 'Reset sort' })
      .forEach((button) => expect(button).toBeDisabled())
  })

  it('puts empty values first ascending and last descending so sparse columns still flip', () => {
    type SparseRow = { id: string; name: string; saml?: string }
    const sparseColumns: ColumnDef<SparseRow>[] = [
      { key: 'name', label: 'Name' },
      { key: 'saml', label: 'SAML' },
    ]
    const sparseData: SparseRow[] = [
      { id: 'a', name: 'Alpha', saml: 'urn:x' },
      { id: 'b', name: 'Bravo' },
      { id: 'c', name: 'Charlie', saml: '' },
    ]
    render(<GluuTable columns={sparseColumns} data={sparseData} />, { wrapper: Wrapper })
    const samlHeader = screen.getByRole('button', { name: /SAML/i })

    fireEvent.click(samlHeader)
    expect(getNameColumnOrder()).toEqual(['Bravo', 'Charlie', 'Alpha'])

    fireEvent.click(samlHeader)
    expect(getNameColumnOrder()).toEqual(['Alpha', 'Bravo', 'Charlie'])
  })

  it('keeps the last column resize handle hidden when there are no actions', () => {
    render(<GluuTable columns={columns} data={data} />, { wrapper: Wrapper })
    const resizeHandles = screen.getAllByRole('separator', { name: /Resize column/i })
    // 2 columns, no actions -> only the first column gets a resize handle
    expect(resizeHandles).toHaveLength(columns.length - 1)
  })

  it('orders row actions by kind whatever order they are passed in', () => {
    const actions = [
      { icon: 'i', tooltip: 'Delete', kind: ROW_ACTION_KIND.DELETE, onClick: jest.fn() },
      { icon: 'i', tooltip: 'Download', kind: ROW_ACTION_KIND.DOWNLOAD, onClick: jest.fn() },
      { icon: 'i', tooltip: 'Edit', kind: ROW_ACTION_KIND.EDIT, onClick: jest.fn() },
      { icon: 'i', tooltip: 'View', kind: ROW_ACTION_KIND.VIEW, onClick: jest.fn() },
    ]
    render(<GluuTable columns={columns} data={data.slice(0, 1)} actions={actions} />, {
      wrapper: Wrapper,
    })
    const order = within(getRows()[0]!)
      .getAllByRole('button')
      .map((b) => b.getAttribute('title'))
      .filter(Boolean)
    expect(order).toEqual(['View', 'Edit', 'Download', 'Delete'])
  })

  it('shows a resize handle on every column when actions are present', () => {
    const actions = [
      { icon: 'icon', tooltip: 'Edit', kind: ROW_ACTION_KIND.EDIT, onClick: jest.fn() },
    ]
    render(<GluuTable columns={columns} data={data} actions={actions} />, { wrapper: Wrapper })
    const resizeHandles = screen.getAllByRole('separator', { name: /Resize column/i })
    expect(resizeHandles).toHaveLength(columns.length)
  })

  it('renders an action disabled per row rather than removing it', () => {
    const onClick = jest.fn()
    const actions = [
      {
        icon: 'icon',
        tooltip: 'Edit',
        kind: ROW_ACTION_KIND.EDIT,
        onClick,
        disabled: (row: Row) => row.id === 'a',
      },
    ]
    render(<GluuTable columns={columns} data={data} actions={actions} />, { wrapper: Wrapper })

    const buttons = screen.getAllByRole('button', { name: 'Edit' })
    expect(buttons).toHaveLength(data.length)
    expect(buttons[0]).toBeDisabled()
    expect(buttons[1]).toBeEnabled()

    fireEvent.click(buttons[0])
    expect(onClick).not.toHaveBeenCalled()
  })
  it.each([
    [true, '1-3 of 3+', false],
    [false, '1-3 of 3', true],
  ])('with hasMore %s shows %s and next disabled %s', (hasMore, label, disabled) => {
    const onPageChange = jest.fn()
    render(
      <GluuTable
        columns={columns}
        data={data}
        pagination={{
          page: 0,
          rowsPerPage: 3,
          totalItems: 3,
          hasMore,
          onPageChange,
          onRowsPerPageChange: jest.fn(),
        }}
      />,
      { wrapper: Wrapper },
    )
    expect(screen.getByText(label)).toBeInTheDocument()
    const next = screen.getByTitle(/next page/i)
    expect(next.hasAttribute('disabled')).toBe(disabled)
    fireEvent.click(next)
    expect(onPageChange).toHaveBeenCalledTimes(disabled ? 0 : 1)
  })

  it('widens numeric and pixel-string fixed columns to fit their rendered header labels', () => {
    const labelWidths: Record<string, number> = {
      'Name': 30,
      'Supress authorization': 170,
      'Serial': 60,
    }
    const rectSpy = jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        const width =
          this.dataset.headerLabel != null ? (labelWidths[this.textContent ?? ''] ?? 0) : 0
        return { width } as DOMRect
      })
    const fixedColumns: ColumnDef<Row>[] = [
      { key: 'name', label: 'Name', width: 140 },
      { key: 'count', label: 'Supress authorization', width: '140px', sortable: false },
      { key: 'id', label: 'Serial', width: '9ch' },
    ]
    const { container } = render(<GluuTable columns={fixedColumns} data={data} />, {
      wrapper: Wrapper,
    })
    const table = container.querySelector('table')!

    expect(table.style.getPropertyValue('--gluu-col-min-0')).toBe('110px')
    expect(table.style.getPropertyValue('--gluu-col-min-1')).toBe('204px')
    expect(table.style.getPropertyValue('--gluu-col-min-2')).toBe('')
    rectSpy.mockRestore()
  })

  it('keeps the column widths when a search leaves the table empty', () => {
    const rectSpy = jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        const widths = [60, 120, 400]
        return { width: widths[Number(this.dataset.cellContent)] ?? 0 } as DOMRect
      })
    const clientWidthSpy = jest
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(1000)
    const { container, rerender } = render(<GluuTable columns={columns} data={data} />, {
      wrapper: Wrapper,
    })
    const widths = () => {
      const { style } = container.querySelector('table') as HTMLTableElement
      return columns.map((_, index) => style.getPropertyValue(`--gluu-col-w-${index}`))
    }
    const filled = widths()
    expect(new Set(filled).size).toBeGreaterThan(1)

    rerender(<GluuTable columns={columns} data={[]} />)
    expect(widths()).toEqual(filled)
    rectSpy.mockRestore()
    clientWidthSpy.mockRestore()
  })
})
