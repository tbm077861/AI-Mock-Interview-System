import json, sys
from statistics import mean
def pearson(x,y):
    mx,my=mean(x),mean(y)
    num=sum((a-mx)*(b-my) for a,b in zip(x,y))
    dx=sum((a-mx)**2 for a in x); dy=sum((b-my)**2 for b in y)
    return num/(dx*dy)**0.5
def ranks(v):
    o=sorted(range(len(v)),key=lambda i:v[i]); r=[0]*len(v); i=0
    while i<len(o):
        j=i
        while j+1<len(o) and v[o[j+1]]==v[o[i]]: j+=1
        for k in range(i,j+1): r[o[k]]=(i+j)/2+1
        i=j+1
    return r
def band(t): return 0 if t<=20 else 1 if t<=40 else 2 if t<=60 else 3 if t<=80 else 4
def qwk(x,y,K=5):
    n=len(x); O=[[0]*K for _ in range(K)]
    for a,b in zip(x,y): O[band(a)][band(b)]+=1
    rs=[sum(r) for r in O]; cs=[sum(O[i][j] for i in range(K)) for j in range(K)]
    num=den=0
    for i in range(K):
        for j in range(K):
            w=(i-j)**2/(K-1)**2; num+=w*O[i][j]; den+=w*rs[i]*cs[j]/n
    return 1-num/den
for run,key in [('gpt-4o-mini','gpt'),('gemini','gemini')]:
    R=json.load(open(f'{run}/ketqua_cham.json',encoding='utf-8'))
    ref=[r['reference']['total'] for r in R]
    for k in [key,'mock']:
        x=[r[k]['total'] for r in R]
        print(run,k,round(pearson(x,ref),3),round(pearson(ranks(x),ranks(ref)),3),round(mean(abs(a-b) for a,b in zip(x,ref)),3),round(qwk(x,ref),3))
