/* ===== TenFC 포인트 공통 모듈 (베타) =====
   적립 기준(점수) 변경은 아래 POINTS 값만 수정하세요.
   - 적립 대상: 정회원·부관리자·주관리자 (용병/지인/탈퇴/테스트 계정 제외)
   - 스토어 이용: 정회원(member)만
   - 같은 ref_key는 DB(unique)에서 1번만 인정 → 투표를 바꾸거나 버튼을 여러 번 눌러도 중복 적립되지 않음 */
const TFP = (() => {
    const POINTS = { login: 1, vote: 1, attend: 10, champ: 5, poll: 2, video: 2, referral: 30 };
    const EARN_ROLES = ['member', 'admin', 'sub_admin'];
    const gone = m => !!(m && (m.isWithdrawn || m.is_withdrawn));
    const roleOf = u => (u ? (u.role || 'member') : null);
    const canEarn = u => !!u && !!u.name && u.name !== '테스트' && !gone(u) && EARN_ROLES.includes(roleOf(u));
    const TEST_ADMIN_SHOP = true; // 테스트 기간: 최고관리자도 교환 가능 (정식 오픈 전 false 로 변경)
    const canShop = u => !!u && !gone(u) && (roleOf(u) === 'member' || (TEST_ADMIN_SHOP && roleOf(u) === 'admin'));
    const fmt = n => String(Math.round((Number(n) || 0) * 10) / 10);
    const today = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

    async function adjust(client, name, delta, reason, refKey) {
        try {
            const { error } = await client.from('point_ledger').upsert(
                { member_name: name, points: delta, reason, ref_key: refKey },
                { onConflict: 'member_name,ref_key', ignoreDuplicates: true });
            if (error) { console.warn('포인트 처리 실패:', error.message); return false; }
            return true;
        } catch (e) { console.warn('포인트 처리 오류:', e); return false; }
    }
    async function award(client, user, refKey, points, reason) {
        if (!canEarn(user)) return false;
        return adjust(client, user.name, points, reason, refKey);
    }
    async function balance(client, name) {
        try {
            const { data, error } = await client.from('point_ledger').select('points').eq('member_name', name);
            if (error || !data) return 0;
            return Math.round(data.reduce((s, r) => s + (Number(r.points) || 0), 0) * 10) / 10;
        } catch (e) { return 0; }
    }
    let lastError = '';
    async function history(client, name, limit = 50) {
        const { data, error } = await client.from('point_ledger').select('*').eq('member_name', name)
            .order('created_at', { ascending: false }).limit(limit);
        lastError = error ? error.message : '';
        return data || [];
    }
    async function allBalances(client) {
        const sum = {};
        try {
            for (let from = 0; ; from += 1000) {
                const { data, error } = await client.from('point_ledger').select('member_name,points').order('id', { ascending: true }).range(from, from + 999);
                if (error || !data) break;
                data.forEach(r => { sum[r.member_name] = (sum[r.member_name] || 0) + (Number(r.points) || 0); });
                if (data.length < 1000) break;
            }
        } catch (e) { console.warn('전체 포인트 조회 오류:', e); }
        Object.keys(sum).forEach(k => { sum[k] = Math.round(sum[k] * 10) / 10; });
        return sum;
    }
    return { POINTS, canEarn, canShop, today, fmt, adjust, award, balance, allBalances, history, getLastError: () => lastError };
})();
