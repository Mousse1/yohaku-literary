export function collaborationProject(work,works,projects){
 const seen=new Set();let current=work;
 while(current&&!seen.has(current.id)){
  if(projects.some(p=>p.work_id===current.id))return current;
  seen.add(current.id);current=works.find(w=>w.id===current.parent_work_id);
 }
 return null;
}
