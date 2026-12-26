import path from 'node:path';
import {createHash} from 'node:crypto';
import {unzipSync,zipSync,strFromU8,strToU8} from 'fflate';
import {DOMParser,XMLSerializer} from '@xmldom/xmldom';
import {CmsError} from './cms-store.mjs';
import {csvHeaders,inquiryRowValues,inquiryCompleted} from './inquiry-model.mjs';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const children=(element,name)=>Array.from(element.childNodes||[]).filter(x=>x.nodeType===1&&(!name||x.localName===name));
const hash=value=>createHash('sha256').update(String(value??'')).digest('base64url');
const editable=[16,17,18,19,22,24,25,26];
const column=index=>{let s='';for(let n=index;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
const columnNumber=name=>String(name).split('').reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
const rangeEnd=ref=>{const m=String(ref||'A1').split(':').pop().match(/^([A-Z]+)(\d+)$/);return {column:m?columnNumber(m[1]):1,row:m?Number(m[2]):1};};
const parse=value=>{if(/<!DOCTYPE|<!ENTITY/i.test(value))throw new CmsError('엑셀 파일 형식을 확인해 주세요.',422);return new DOMParser({onError:()=>{throw new Error('Invalid worksheet XML');}}).parseFromString(value,'application/xml');};
const serialize=document=>strToU8(new XMLSerializer().serializeToString(document));

// Updates the application's existing worksheet; all other workbook parts stay
// untouched. Cell values are inline strings, so applicant text is never a formula.
export function mergeInquiryWorkbook(bytes,records,previous={}){
  if(bytes.byteLength>8_000_000)throw new CmsError('자동 저장할 엑셀 파일의 크기를 확인해 주세요.',413);
  let total=0;const files=unzipSync(bytes,{filter:file=>{total+=file.originalSize;if(file.originalSize>20_000_000||total>40_000_000)throw new CmsError('엑셀 파일의 용량을 확인해 주세요.',413);return true;}});
  const xml=name=>{if(!files[name])throw new CmsError('상담 관리 엑셀 양식을 확인해 주세요.',422);return parse(strFromU8(files[name]));};
  const workbook=xml('xl/workbook.xml'),sheets=Array.from(workbook.getElementsByTagNameNS(ns,'sheet')),sheet=sheets.find(s=>s.getAttribute('name')==='상담접수');
  if(!sheet)throw new CmsError('엑셀에 상담접수 시트가 없습니다.',422);
  const rels=xml('xl/_rels/workbook.xml.rels'),relationship=Array.from(rels.getElementsByTagName('Relationship')).find(r=>r.getAttribute('Id')===sheet.getAttribute('r:id'));
  if(!relationship||relationship.getAttribute('TargetMode')==='External')throw new CmsError('상담 시트 연결을 확인해 주세요.',422);
  const target=relationship.getAttribute('Target'),sheetPath=target.startsWith('/')?target.slice(1):path.posix.normalize('xl/'+target);
  if(!sheetPath.startsWith('xl/worksheets/'))throw new CmsError('상담 시트 경로를 확인해 주세요.',422);
  const document=xml(sheetPath),sheetData=document.getElementsByTagNameNS(ns,'sheetData')[0];if(!sheetData)throw new CmsError('상담 시트 내용을 확인해 주세요.',422);
  const shared=files['xl/sharedStrings.xml']?Array.from(xml('xl/sharedStrings.xml').getElementsByTagNameNS(ns,'si')).map(si=>Array.from(si.getElementsByTagNameNS(ns,'t')).map(t=>t.textContent).join('')):[];
  const cellValue=cell=>{if(!cell)return '';const type=cell.getAttribute('t'),v=children(cell,'v')[0]?.textContent||'';return type==='s'?(shared[Number(v)]||''):type==='inlineStr'?Array.from(cell.getElementsByTagNameNS(ns,'t')).map(t=>t.textContent).join(''):v;};
  const cells=row=>new Map(children(row,'c').map(c=>[c.getAttribute('r').replace(/\d+$/,''),c]));
  const rows=children(sheetData,'row'),byNumber=new Map(rows.map(row=>[Number(row.getAttribute('r')),row])),header=cells(byNumber.get(8)||{});
  if(!csvHeaders.every((value,i)=>cellValue(header.get(column(i+2)))===value))throw new CmsError('상담 관리 양식의 27개 제목을 유지해 주세요.',422);
  const workflows=new Map();let headerEnd=28;
  for(const [name,c]of header){const n=columnNumber(name),label=cellValue(c).replace(/\s/g,'');if(label)headerEnd=Math.max(headerEnd,n);if(n<=28)continue;
    if(['상담스탭','상담스텝','상담스태프','상담담당자'].includes(label))workflows.set(n-2,'staff');
    if(['완료체크','상담완료','상담완료체크'].includes(label))workflows.set(n-2,'done');
    if(['상담기록','상담기록메모','담당자메모'].includes(label)||/^상담메모\d*$/.test(label))workflows.set(n-2,'memo');
  }
  const comparable=(c,index)=>{const value=cellValue(c);if(workflows.get(index)==='done'){if(['','0','FALSE','미완료'].includes(value.toUpperCase()))return false;if(['1','TRUE','완료'].includes(value.toUpperCase()))return true;}return value;};
  const dimension=document.getElementsByTagNameNS(ns,'dimension')[0],oldExtent=rangeEnd(dimension?.getAttribute('ref'));let usedColumn=Math.max(oldExtent.column,headerEnd);
  const indexed=new Map();let last=8;
  for(const row of rows){const n=Number(row.getAttribute('r'));if(n<=8)continue;const map=cells(row);if([...map].some(([col,c])=>{const value=comparable(c,columnNumber(col)-2);return (value!==false&&value!=='')||children(c,'f').length;}))last=Math.max(last,n);const id=cellValue(map.get('B'));if(/^lead_\d{8}_/.test(id)){if(indexed.has(id))throw new CmsError('엑셀에 같은 접수번호가 중복되어 있습니다.',409);indexed.set(id,row);}}
  const active=new Set(records.map(r=>r.id)),state={},conflicts=[];let changed=false,added=0,removed=0;
  const writeCell=(row,col,value)=>{const map=cells(row);let cell=map.get(col);if(!cell){cell=document.createElementNS(ns,'c');cell.setAttribute('r',col+row.getAttribute('r'));const template=cells(byNumber.get(9)||{}).get(col);for(const attr of ['s','cm','vm','ph'])if(template?.hasAttribute(attr))cell.setAttribute(attr,template.getAttribute(attr));row.appendChild(cell);}while(cell.firstChild)cell.removeChild(cell.firstChild);if(typeof value==='boolean'){cell.setAttribute('t','b');const v=document.createElementNS(ns,'v');v.appendChild(document.createTextNode(value?'1':'0'));cell.appendChild(v);}else{cell.setAttribute('t','inlineStr');const is=document.createElementNS(ns,'is'),t=document.createElementNS(ns,'t');t.setAttribute('xml:space','preserve');t.appendChild(document.createTextNode(String(value??'')));is.appendChild(t);cell.appendChild(is);}changed=true;};
  const managed=new Set([...Array.from({length:27},(_,i)=>i),...workflows.keys()]);
  for(const [id,row]of indexed)if(previous[id]&&!active.has(id)){for(const i of managed){const col=column(i+2),c=cells(row).get(col);if(c){if(workflows.get(i)==='done')writeCell(row,col,false);else{while(c.firstChild)c.removeChild(c.firstChild);c.removeAttribute('t');changed=true;}}}removed++;}
  for(const record of [...records].sort((a,b)=>a.createdAt.localeCompare(b.createdAt))){
    const values=inquiryRowValues(record).map(v=>String(v??'')),updates=new Map(editable.map(i=>[i,values[i]]));for(const [i,kind]of workflows)updates.set(i,kind==='staff'?record.assignee:kind==='done'?inquiryCompleted(record):record.notes);
    const old=previous[record.id],baseline=old?.cells?{...old.cells}:Object.fromEntries([...updates].map(([i,v])=>[i,hash(v)]));let row=indexed.get(record.id);
    if(!row){last++;if(last>10008)throw new CmsError('상담 엑셀의 행 수를 확인해 주세요.',413);row=byNumber.get(last);if(!row){row=document.createElementNS(ns,'row');row.setAttribute('r',String(last));sheetData.appendChild(row);byNumber.set(last,row);}for(let i=0;i<27;i++)writeCell(row,column(i+2),values[i]);for(const [i]of workflows)writeCell(row,column(i+2),updates.get(i));added++;}
    else if(old){const remote=cells(row);for(const [i,value]of updates){const incoming=hash(value),c=remote.get(column(i+2));if(old.cells[i]===undefined){baseline[i]=incoming;continue;}if(incoming===old.cells[i])continue;const actual=hash(comparable(c,i));if(children(c||{},'f').length&&actual!==incoming){conflicts.push(record.id+':'+column(i+2));continue;}if(actual===old.cells[i]||actual===incoming){if(actual!==incoming)writeCell(row,column(i+2),value);baseline[i]=incoming;}else conflicts.push(record.id+':'+column(i+2));}}
    state[record.id]={cells:baseline};
  }
  if(changed){for(const row of children(sheetData,'row')){const ordered=children(row,'c').sort((a,b)=>{const index=c=>c.getAttribute('r').replace(/\d+$/,'').split('').reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0);return index(a)-index(b);});for(const c of ordered)row.appendChild(c);}for(const row of children(sheetData,'row').sort((a,b)=>Number(a.getAttribute('r'))-Number(b.getAttribute('r'))))sheetData.appendChild(row);
    const bottom=Math.max(last,oldExtent.row);if(dimension)dimension.setAttribute('ref','A1:'+column(usedColumn)+bottom);const filter=document.getElementsByTagNameNS(ns,'autoFilter')[0];if(filter){const old=rangeEnd(filter.getAttribute('ref'));filter.setAttribute('ref','B8:'+column(Math.max(headerEnd,old.column))+Math.max(last,old.row));}files[sheetPath]=serialize(document);
    for(const name of Object.keys(files).filter(n=>/^xl\/tables\/[^/]+\.xml$/.test(n))){
      const table=xml(name),root=table.documentElement,columns=Array.from(root.getElementsByTagNameNS(ns,'tableColumn')),names=columns.map(c=>c.getAttribute('name'));
      if(root.getAttribute('ref')?.startsWith('B8:')&&csvHeaders.every((value,i)=>names[i]===value)){
        const old=rangeEnd(root.getAttribute('ref')),endColumn=Math.max(old.column,headerEnd,columns.length+1),ref='B8:'+column(endColumn)+Math.max(last,old.row),list=root.getElementsByTagNameNS(ns,'tableColumns')[0];let id=Math.max(0,...columns.map(c=>Number(c.getAttribute('id'))||0));
        for(let n=columns.length+2;n<=endColumn;n++){
          const label=cellValue(header.get(column(n)));
          if(!label||names.includes(label))throw new CmsError('추가한 엑셀 열의 제목이 비어 있거나 중복되어 있습니다.',422);
          const c=table.createElementNS(ns,'tableColumn');c.setAttribute('id',String(++id));c.setAttribute('name',label);list.appendChild(c);names.push(label);
        }
        list.setAttribute('count',String(names.length));root.setAttribute('ref',ref);const f=root.getElementsByTagNameNS(ns,'autoFilter')[0];if(f)f.setAttribute('ref',ref);files[name]=serialize(table);
      }
    }
  }
  return {bytes:changed?zipSync(files,{level:6}):bytes,rows:state,changed,added,removed,conflicts:conflicts.length};
}
